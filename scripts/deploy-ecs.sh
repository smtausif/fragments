#!/usr/bin/env bash
# Deploy a previously published ECR tag. Requires AWS CLI v2, jq and Docker CLI.
# Docker manifest inspection is client-side; a Docker daemon is not needed here.
set -Eeuo pipefail
export AWS_PAGER=''
export AWS_CLI_AUTO_PROMPT=off
trap 'exit_code=$?; printf "ERROR: deployment failed at line %s (exit %s); existing resources are retained.\n" "$LINENO" "$exit_code" >&2; exit "$exit_code"' ERR

readonly REGION=us-east-2
readonly ACCOUNT_ID=542784561588
readonly CLUSTER=fragments
readonly SERVICE=${ECS_SERVICE_NAME:-fragments-service}
readonly REPOSITORY=fragments
readonly REGISTRY=542784561588.dkr.ecr.us-east-2.amazonaws.com
readonly TARGET_GROUP_ARN=arn:aws:elasticloadbalancing:us-east-2:542784561588:targetgroup/fragments-tg/cd049468b5297a8f
readonly ECS_SG=sg-0544b9560bf915547
readonly VPC_ID=vpc-0c177bfb1b7cd815f
readonly LOG_GROUP=/ecs/fragments
readonly IMAGE_TAG=${1:-latest}
readonly SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
readonly TASK_TEMPLATE="$SCRIPT_DIR/../ecs/task-definition.json"

log() { printf '%s\n' "$*" >&2; }
die() { log "ERROR: $*"; exit 1; }
aws_cli() {
  aws --region "$REGION" --no-cli-pager --output json \
    --cli-connect-timeout 10 --cli-read-timeout 60 "$@"
}

# Project the API response onto the template's fields, ignoring ECS-generated
# metadata/defaults. Keep all array entries so extra environment/secret entries
# are detected. Normalize array ordering and omitted empty arrays before comparison.
canonical_task() {
  jq -S --argjson template "$task_json" '
    def project($reference):
      . as $value |
      if ($reference | type) == "object" then
        reduce ($reference | keys[]) as $key
          ({}; .[$key] = ($value[$key] | project($reference[$key])))
      elif ($reference | type) == "array" then
        if ($reference | length) == 0 then (. // [])
        else map(project($reference[0])) end
      else . end;
    project($template) |
    .requiresCompatibilities |= sort |
    .containerDefinitions |= (map(.environment |= sort_by(.name)) | sort_by(.name))
  '
}

for tool in aws jq docker; do
  command -v "$tool" >/dev/null 2>&1 || die "Install $tool before deployment."
done
[[ $# -le 1 ]] || die 'Usage: bash scripts/deploy-ecs.sh [existing-ecr-image-tag]'
[[ "$IMAGE_TAG" =~ ^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,127}$ ]] || die 'Invalid ECR image tag.'
[[ -f "$TASK_TEMPLATE" ]] || die "Task definition is missing: $TASK_TEMPLATE"
jq -e '.family == "fragments" and .runtimePlatform.cpuArchitecture == "X86_64" and
  .runtimePlatform.operatingSystemFamily == "LINUX"' "$TASK_TEMPLATE" >/dev/null || die 'Invalid task template.'

account=$(aws_cli sts get-caller-identity --query Account --output text)
[[ "$account" == "$ACCOUNT_ID" ]] || die "Expected account $ACCOUNT_ID; authenticated to $account instead."
cluster=$(aws_cli ecs describe-clusters --clusters "$CLUSTER")
jq -e '.clusters[0].status == "ACTIVE" and (.failures | length) == 0' <<< "$cluster" >/dev/null || die 'The fragments cluster is not active; complete network/cluster setup first.'
target_group=$(aws_cli elbv2 describe-target-groups --target-group-arns "$TARGET_GROUP_ARN")
jq -e --arg vpc "$VPC_ID" '.TargetGroups[0] | .VpcId == $vpc and .TargetType == "ip" and
  .Protocol == "HTTP" and .Port == 8080 and .HealthCheckPath == "/" and
  (.LoadBalancerArns | length) == 1' <<< "$target_group" >/dev/null || die 'Target group must be attached to an ALB and use IP targets, HTTP/8080 and health path / in the supplied VPC.'

# Fail before creating a log group or task revision if no initial image exists.
if image_details=$(aws_cli ecr describe-images --registry-id "$ACCOUNT_ID" \
  --repository-name "$REPOSITORY" --image-ids "imageTag=$IMAGE_TAG" 2>&1); then
  image_digest=$(jq -er '.imageDetails[0].imageDigest | select(startswith("sha256:"))' <<< "$image_details")
else
  image_exit_code=$?
  printf '%s\n' "$image_details" >&2
  if [[ "$image_details" == *'ImageNotFoundException'* ]]; then
    log "Publish a Linux/AMD64 image tagged $IMAGE_TAG to $REGISTRY/$REPOSITORY first; see ecs/README.md."
  fi
  exit "$image_exit_code"
fi
readonly IMAGE_URI="$REGISTRY/$REPOSITORY@$image_digest"

work_dir=$(mktemp -d)
trap 'rm -rf -- "$work_dir"' EXIT
# Keep ECR's temporary Docker login separate from the user's Docker config.
mkdir -p "$work_dir/docker"
aws_cli ecr get-login-password | docker --config "$work_dir/docker" login \
  --username AWS --password-stdin "$REGISTRY" >/dev/null
manifest=$(docker --config "$work_dir/docker" manifest inspect --verbose "$IMAGE_URI")
jq -e '[.. | objects | .platform? // empty |
  select(.os == "linux" and .architecture == "amd64")] | length > 0' \
  <<< "$manifest" >/dev/null || die 'Selected image does not support Linux/AMD64. Publish with --platform linux/amd64; nothing was deployed.'

services=$(aws_cli ecs describe-services --cluster "$CLUSTER" --services "$SERVICE")
jq -e 'all(.failures[]; .reason == "MISSING") and
  all(.services[]; .status == "ACTIVE" or .status == "INACTIVE")' \
  <<< "$services" >/dev/null || die 'Service lookup failed or the existing service is still draining.'
existing_service=$(jq -c '.services[] | select(.status == "ACTIVE")' <<< "$services")
if [[ -n "$existing_service" ]]; then
  jq -e '.deploymentController.type == "ECS" and
    (.launchType == "FARGATE" or
      ((.capacityProviderStrategy | length) > 0 and
       all(.capacityProviderStrategy[]; .capacityProvider == "FARGATE")))' \
    <<< "$existing_service" >/dev/null || die 'Existing service must use the ECS deployment controller and Fargate.'
fi

log_groups=$(aws_cli logs describe-log-groups --log-group-name-prefix "$LOG_GROUP")
if ! jq -e --arg name "$LOG_GROUP" 'any(.logGroups[]; .logGroupName == $name)' <<< "$log_groups" >/dev/null; then
  if log_result=$(aws_cli logs create-log-group --log-group-name "$LOG_GROUP" 2>&1); then
    log "Created CloudWatch log group $LOG_GROUP"
  elif [[ "$log_result" != *'ResourceAlreadyExistsException'* ]]; then
    printf '%s\n' "$log_result" >&2
    die 'Unable to create the CloudWatch log group.'
  fi
else
  log "Reusing CloudWatch log group $LOG_GROUP"
fi

task_json=$(jq --arg image "$IMAGE_URI" '.containerDefinitions[0].image = $image' "$TASK_TEMPLATE")
family=$(jq -r '.family' <<< "$task_json")
latest_task=$(aws_cli ecs list-task-definitions --family-prefix "$family" --status ACTIVE --sort DESC |
  jq -r --arg family "$family" '[.taskDefinitionArns[] | select(split("/")[1] | startswith($family + ":"))][0] // empty')
task_definition_arn=''
if [[ -n "$latest_task" ]]; then
  existing_task=$(aws_cli ecs describe-task-definition --task-definition "$latest_task" | jq '.taskDefinition')
  if [[ $(canonical_task <<< "$existing_task") == "$(canonical_task <<< "$task_json")" ]]; then
    task_definition_arn=$latest_task
    log "Reusing unchanged task definition $task_definition_arn"
  fi
fi
if [[ -z "$task_definition_arn" ]]; then
  printf '%s\n' "$task_json" > "$work_dir/task-definition.json"
  task_definition_arn=$(aws_cli ecs register-task-definition \
    --cli-input-json "file://$work_dir/task-definition.json" \
    --query 'taskDefinition.taskDefinitionArn' --output text)
  log "Registered task definition $task_definition_arn"
fi

network_configuration='{"awsvpcConfiguration":{"subnets":["subnet-09b88725fe71f7a60","subnet-0cb36df5b07245bc8","subnet-0f6d4d64b40a3266c"],"securityGroups":["sg-0544b9560bf915547"],"assignPublicIp":"ENABLED"}}'
load_balancers=$(jq -cn --arg tg "$TARGET_GROUP_ARN" '[{targetGroupArn:$tg,containerName:"fragments",containerPort:8080}]')
deployment_configuration='{"maximumPercent":200,"minimumHealthyPercent":100,"deploymentCircuitBreaker":{"enable":true,"rollback":true}}'

if [[ -z "$existing_service" ]]; then
  log "Creating Fargate service $SERVICE"
  aws_cli ecs create-service --cluster "$CLUSTER" --service-name "$SERVICE" \
    --task-definition "$task_definition_arn" --desired-count 1 --launch-type FARGATE \
    --platform-version LATEST --network-configuration "$network_configuration" \
    --load-balancers "$load_balancers" --health-check-grace-period-seconds 60 \
    --deployment-configuration "$deployment_configuration" >/dev/null
else
  # Skip UpdateService entirely on an unchanged rerun, avoiding a new rollout
  # caused merely by resubmitting the network configuration.
  if jq -e --arg task "$task_definition_arn" --argjson network "$network_configuration" \
    --argjson lb "$load_balancers" '
      .taskDefinition == $task and .desiredCount == 1 and
      (.networkConfiguration.awsvpcConfiguration.subnets | sort) == ($network.awsvpcConfiguration.subnets | sort) and
      (.networkConfiguration.awsvpcConfiguration.securityGroups | sort) == ($network.awsvpcConfiguration.securityGroups | sort) and
      .networkConfiguration.awsvpcConfiguration.assignPublicIp == "ENABLED" and
      (.loadBalancers | map({targetGroupArn,containerName,containerPort})) == $lb and
      .healthCheckGracePeriodSeconds == 60 and
      .deploymentConfiguration.maximumPercent == 200 and .deploymentConfiguration.minimumHealthyPercent == 100 and
      .deploymentConfiguration.deploymentCircuitBreaker.enable == true and
      .deploymentConfiguration.deploymentCircuitBreaker.rollback == true
    ' <<< "$existing_service" >/dev/null; then
    log "Reusing unchanged Fargate service $SERVICE"
  else
    log "Updating existing Fargate service $SERVICE"
    aws_cli ecs update-service --cluster "$CLUSTER" --service "$SERVICE" \
      --task-definition "$task_definition_arn" --desired-count 1 --platform-version LATEST \
      --network-configuration "$network_configuration" --load-balancers "$load_balancers" \
      --health-check-grace-period-seconds 60 --deployment-configuration "$deployment_configuration" >/dev/null
  fi
fi

log 'Waiting for the ECS service to stabilize (AWS CLI waiter: up to about 10 minutes)'
if aws_cli ecs wait services-stable --cluster "$CLUSTER" --services "$SERVICE"; then
  final_service=$(aws_cli ecs describe-services --cluster "$CLUSTER" --services "$SERVICE")
else
  aws_cli ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
    --query 'services[0].{Service:serviceName,Deployments:deployments,RecentEvents:events[:10]}' >&2
  die 'Service did not stabilize; inspect ECS events, stopped tasks and CloudWatch logs.'
fi
# A circuit-breaker rollback can also reach a stable state. Confirm this image's
# intended revision actually deployed, rather than reporting the rollback as success.
jq -e --arg task "$task_definition_arn" '.services[0] | .taskDefinition == $task and
  .runningCount == 1 and .pendingCount == 0 and
  any(.deployments[]; .status == "PRIMARY" and .taskDefinition == $task and .rolloutState == "COMPLETED")' \
  <<< "$final_service" >/dev/null || die 'Service stabilized on a different revision or failed to complete this deployment.'

cat <<RESULTS
Region: $REGION
Cluster: $CLUSTER
Service: $SERVICE
Service ARN: $(jq -r '.services[0].serviceArn' <<< "$final_service")
Task definition ARN: $task_definition_arn
Image: $IMAGE_URI
CloudWatch log group: $LOG_GROUP
Target group ARN: $TARGET_GROUP_ARN
ECS security group: $ECS_SG
API: http://fragments-alb-397996514.us-east-2.elb.amazonaws.com
RESULTS
