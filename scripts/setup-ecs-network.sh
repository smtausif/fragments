#!/usr/bin/env bash
# Requires AWS CLI v2, jq, and credentials for the intended AWS account.
# Re-running reconciles the same resources; no ECS service or tasks are deployed.
set -Eeuo pipefail
export AWS_PAGER=''
export AWS_CLI_AUTO_PROMPT=off
trap 'exit_code=$?; printf "ERROR: setup failed at line %s (exit %s). Fix the reported error and rerun; existing resources are retained.\n" "$LINENO" "$exit_code" >&2; exit "$exit_code"' ERR

readonly REGION=us-east-2
readonly VPC_ID=vpc-0c177bfb1b7cd815f
readonly ALB_SG=sg-0257a7c8bad1975e4
readonly ECS_SG=sg-0544b9560bf915547
readonly CLUSTER_NAME=fragments
readonly SUBNET_IDS=(
  subnet-09b88725fe71f7a60
  subnet-0cb36df5b07245bc8
  subnet-0f6d4d64b40a3266c
)
# Override names to select an existing resource if discovery finds ambiguity.
ALB_NAME=${ALB_NAME:-fragments-alb}
TARGET_GROUP_NAME=${TARGET_GROUP_NAME:-fragments-tg}

log() { printf '%s\n' "$*" >&2; }
die() { log "ERROR: $*"; exit 1; }
aws_cli() {
  aws --region "$REGION" --no-cli-pager --output json \
    --cli-connect-timeout 10 --cli-read-timeout 60 "$@"
}

ensure_ecs_service_linked_role() {
  local role_result role_exit_code
  if role_result=$(aws_cli iam get-role --role-name AWSServiceRoleForECS 2>&1); then
    log 'Reusing AWSServiceRoleForECS'
    return 0
  else
    role_exit_code=$?
  fi
  if [[ "$role_result" != *'NoSuchEntity'* ]]; then
    printf '%s\n' "$role_result" >&2
    return "$role_exit_code"
  fi

  log 'Creating the ECS service-linked role for ecs.amazonaws.com'
  if role_result=$(aws_cli iam create-service-linked-role --aws-service-name ecs.amazonaws.com 2>&1); then
    log 'Waiting 10 seconds for IAM propagation'
    sleep 10
  else
    role_exit_code=$?
    # Do not hide Academy permission errors or substitute a different IAM role.
    printf '%s\n' "$role_result" >&2
    return "$role_exit_code"
  fi
}

create_ecs_cluster() {
  local attempt cluster_result cluster_exit_code
  for ((attempt = 1; attempt <= 6; attempt++)); do
    if cluster_result=$(aws_cli ecs create-cluster --cluster-name "$CLUSTER_NAME" \
      --capacity-providers FARGATE \
      --default-capacity-provider-strategy capacityProvider=FARGATE,weight=1 \
      --query 'cluster.clusterArn' --output text 2>&1); then
      printf '%s\n' "$cluster_result"
      return 0
    else
      cluster_exit_code=$?
    fi
    printf '%s\n' "$cluster_result" >&2
    # Retry only the known IAM propagation error. Permission denials and all
    # other AWS errors stop immediately with their original error and exit code.
    if [[ "$cluster_result" != *'InvalidParameterException'* ]] ||
      [[ "$cluster_result" != *'Unable to assume the service linked role'* &&
         "$cluster_result" != *'Unable to assume the service-linked role'* ]]; then
      return "$cluster_exit_code"
    fi
    if (( attempt == 6 )); then
      log 'ECS still cannot assume its service-linked role after 6 attempts; stopping.'
      return "$cluster_exit_code"
    fi
    log "Waiting 10 seconds for IAM propagation before ECS attempt $((attempt + 1))/6"
    sleep 10
  done
}

for tool in aws jq; do
  command -v "$tool" >/dev/null 2>&1 || die "Install $tool before running this script."
done

# Validate supplied infrastructure and discover resources before making changes.
account_id=$(aws_cli sts get-caller-identity --query Account --output text)
log "Configuring account $account_id in $REGION"
vpc=$(aws_cli ec2 describe-vpcs --vpc-ids "$VPC_ID")
jq -e '.Vpcs[0].State == "available"' <<< "$vpc" >/dev/null || die 'VPC is not available.'
subnets=$(aws_cli ec2 describe-subnets --subnet-ids "${SUBNET_IDS[@]}")
jq -e --arg vpc "$VPC_ID" '
  (.Subnets | length) == 3 and
  all(.Subnets[]; .VpcId == $vpc and .State == "available") and
  ([.Subnets[].AvailabilityZone] | unique | length) == 3
' <<< "$subnets" >/dev/null || die 'Expected three available subnets in distinct AZs in the supplied VPC.'
subnet_set=$(printf '%s\n' "${SUBNET_IDS[@]}" | jq -R . | jq -s 'sort')
security_groups=$(aws_cli ec2 describe-security-groups --group-ids "$ALB_SG" "$ECS_SG")
jq -e --arg vpc "$VPC_ID" '
  (.SecurityGroups | length) == 2 and all(.SecurityGroups[]; .VpcId == $vpc)
' <<< "$security_groups" >/dev/null || die 'Both security groups must belong to the supplied VPC.'

load_balancers=$(aws_cli elbv2 describe-load-balancers)
alb=$(jq -c --arg name "$ALB_NAME" '[.LoadBalancers[] | select(.LoadBalancerName == $name)]' <<< "$load_balancers")
if [[ $(jq 'length' <<< "$alb") -eq 0 ]]; then
  alb=$(jq -c --arg vpc "$VPC_ID" --arg sg "$ALB_SG" '
    [.LoadBalancers[] | select(.VpcId == $vpc and .Type == "application" and
      .Scheme == "internet-facing" and (.SecurityGroups | index($sg)) != null)]
  ' <<< "$load_balancers")
fi
[[ $(jq 'length' <<< "$alb") -le 1 ]] || die 'Multiple matching ALBs exist; select one using ALB_NAME. No ALB was created.'
if [[ $(jq 'length' <<< "$alb") -eq 1 ]]; then
  jq -e --arg vpc "$VPC_ID" --arg sg "$ALB_SG" --argjson subnets "$subnet_set" '
    .[0] | .VpcId == $vpc and .Type == "application" and .Scheme == "internet-facing" and
    .IpAddressType == "ipv4" and (.SecurityGroups | index($sg)) != null and
    ([.AvailabilityZones[].SubnetId] | sort) == $subnets and .State.Code != "failed"
  ' <<< "$alb" >/dev/null || die 'Existing ALB conflicts with the requested VPC, subnets, security group, type, or state.'
  ALB_NAME=$(jq -r '.[0].LoadBalancerName' <<< "$alb")
  alb_arn=$(jq -r '.[0].LoadBalancerArn' <<< "$alb")
else
  alb_arn=''
fi

target_groups=$(aws_cli elbv2 describe-target-groups)
target_group=$(jq -c --arg name "$TARGET_GROUP_NAME" '[.TargetGroups[] | select(.TargetGroupName == $name)]' <<< "$target_groups")
if [[ $(jq 'length' <<< "$target_group") -eq 0 ]]; then
  target_group=$(jq -c --arg vpc "$VPC_ID" --arg alb "$alb_arn" '
    [.TargetGroups[] | select(.VpcId == $vpc and .TargetType == "ip" and
      .Protocol == "HTTP" and .Port == 8080 and .ProtocolVersion == "HTTP1" and
      all(.LoadBalancerArns[]; . == $alb))]
  ' <<< "$target_groups")
fi
[[ $(jq 'length' <<< "$target_group") -le 1 ]] || die 'Multiple matching target groups exist; select one using TARGET_GROUP_NAME. No target group was created.'
if [[ $(jq 'length' <<< "$target_group") -eq 1 ]]; then
  jq -e --arg vpc "$VPC_ID" --arg alb "$alb_arn" '
    .[0] | .VpcId == $vpc and .TargetType == "ip" and .Protocol == "HTTP" and
    .Port == 8080 and .ProtocolVersion == "HTTP1" and
    all(.LoadBalancerArns[]; . == $alb)
  ' <<< "$target_group" >/dev/null || die 'Existing target group conflicts with HTTP/8080, IP targets, the VPC, or ALB association.'
  TARGET_GROUP_NAME=$(jq -r '.[0].TargetGroupName' <<< "$target_group")
  target_group_arn=$(jq -r '.[0].TargetGroupArn' <<< "$target_group")
else
  target_group_arn=''
fi
cluster=$(aws_cli ecs describe-clusters --clusters "$CLUSTER_NAME")
jq -e 'all(.failures[]; .reason == "MISSING") and all(.clusters[]; .status == "ACTIVE" or .status == "INACTIVE")' \
  <<< "$cluster" >/dev/null || die 'ECS cluster lookup failed or the cluster is not ready for reuse.'

log 'Ensuring public IPv4 HTTP ingress on the ALB security group'
alb_rules=$(aws_cli ec2 describe-security-group-rules --filters "Name=group-id,Values=$ALB_SG")
if ! jq -e 'any(.SecurityGroupRules[]; .IsEgress == false and
  (.IpProtocol == "tcp" or .IpProtocol == "6") and .FromPort == 80 and .ToPort == 80 and
  .CidrIpv4 == "0.0.0.0/0")' <<< "$alb_rules" >/dev/null; then
  aws_cli ec2 authorize-security-group-ingress --group-id "$ALB_SG" \
    --protocol tcp --port 80 --cidr 0.0.0.0/0 >/dev/null
fi

log 'Restricting ECS TCP/8080 ingress to the ALB security group'
ecs_rules=$(aws_cli ec2 describe-security-group-rules --filters "Name=group-id,Values=$ECS_SG")
# Remove rules from other sources that expose TCP/8080, including all-traffic
# rules and port ranges containing 8080. Rules unrelated to TCP/8080 are retained.
conflicting_rules=$(jq -r --arg sg "$ALB_SG" '
  .SecurityGroupRules[] | select(.IsEgress == false and
    (.IpProtocol == "-1" or ((.IpProtocol == "tcp" or .IpProtocol == "6") and
      .FromPort <= 8080 and .ToPort >= 8080)) and
    .ReferencedGroupInfo.GroupId != $sg) | .SecurityGroupRuleId
' <<< "$ecs_rules")
while IFS= read -r rule_id; do
  [[ -n "$rule_id" ]] || continue
  log "Removing conflicting ECS ingress rule $rule_id"
  aws_cli ec2 revoke-security-group-ingress --group-id "$ECS_SG" --security-group-rule-ids "$rule_id" >/dev/null
done <<< "$conflicting_rules"
if ! jq -e --arg sg "$ALB_SG" 'any(.SecurityGroupRules[]; .IsEgress == false and
  (.IpProtocol == "tcp" or .IpProtocol == "6") and .FromPort == 8080 and .ToPort == 8080 and
  .ReferencedGroupInfo.GroupId == $sg)' <<< "$ecs_rules" >/dev/null; then
  aws_cli ec2 authorize-security-group-ingress --group-id "$ECS_SG" \
    --protocol tcp --port 8080 --source-group "$ALB_SG" >/dev/null
fi

if [[ -z "$alb_arn" ]]; then
  log "Creating ALB $ALB_NAME"
  alb_arn=$(aws_cli elbv2 create-load-balancer --name "$ALB_NAME" \
    --type application --scheme internet-facing --ip-address-type ipv4 \
    --subnets "${SUBNET_IDS[@]}" --security-groups "$ALB_SG" \
    --query 'LoadBalancers[0].LoadBalancerArn' --output text)
else
  log "Reusing ALB $ALB_NAME"
fi

if [[ -z "$target_group_arn" ]]; then
  log "Creating target group $TARGET_GROUP_NAME"
  target_group_arn=$(aws_cli elbv2 create-target-group --name "$TARGET_GROUP_NAME" \
    --vpc-id "$VPC_ID" --protocol HTTP --protocol-version HTTP1 --port 8080 \
    --target-type ip --health-check-protocol HTTP --health-check-port traffic-port \
    --health-check-path / --matcher HttpCode=200 \
    --query 'TargetGroups[0].TargetGroupArn' --output text)
else
  log "Reusing target group $TARGET_GROUP_NAME"
  if ! jq -e '.[0] | .HealthCheckEnabled == true and .HealthCheckProtocol == "HTTP" and
    .HealthCheckPort == "traffic-port" and .HealthCheckPath == "/" and .Matcher.HttpCode == "200"' \
    <<< "$target_group" >/dev/null; then
    aws_cli elbv2 modify-target-group --target-group-arn "$target_group_arn" \
      --health-check-enabled --health-check-protocol HTTP --health-check-port traffic-port \
      --health-check-path / --matcher HttpCode=200 >/dev/null
  fi
fi

listeners=$(aws_cli elbv2 describe-listeners --load-balancer-arn "$alb_arn")
listener=$(jq -c '[.Listeners[] | select(.Port == 80)]' <<< "$listeners")
if [[ $(jq 'length' <<< "$listener") -eq 0 ]]; then
  listener_arn=$(aws_cli elbv2 create-listener --load-balancer-arn "$alb_arn" \
    --protocol HTTP --port 80 --default-actions "Type=forward,TargetGroupArn=$target_group_arn" \
    --query 'Listeners[0].ListenerArn' --output text)
else
  jq -e 'length == 1 and .[0].Protocol == "HTTP"' <<< "$listener" >/dev/null || die 'Existing port 80 listener is not HTTP.'
  listener_arn=$(jq -r '.[0].ListenerArn' <<< "$listener")
  if ! jq -e --arg tg "$target_group_arn" '.[0].DefaultActions | length == 1 and
    .[0].Type == "forward" and .[0].TargetGroupArn == $tg and
    ((.[0].ForwardConfig.TargetGroups // []) | all(.[]; .TargetGroupArn == $tg))' \
    <<< "$listener" >/dev/null; then
    aws_cli elbv2 modify-listener --listener-arn "$listener_arn" \
      --default-actions "Type=forward,TargetGroupArn=$target_group_arn" >/dev/null
  fi
fi

log 'Waiting for the ALB to become available'
aws_cli elbv2 wait load-balancer-available --load-balancer-arns "$alb_arn"
alb_dns=$(aws_cli elbv2 describe-load-balancers --load-balancer-arns "$alb_arn" \
  --query 'LoadBalancers[0].DNSName' --output text)

if [[ $(jq '[.clusters[] | select(.status == "ACTIVE")] | length' <<< "$cluster") -eq 0 ]]; then
  ensure_ecs_service_linked_role
  log "Creating Fargate cluster $CLUSTER_NAME"
  cluster_arn=$(create_ecs_cluster)
else
  cluster_arn=$(jq -r '.clusters[0].clusterArn' <<< "$cluster")
  log "Reusing ECS cluster $CLUSTER_NAME"
  if ! jq -e '.clusters[0].capacityProviders | index("FARGATE") != null' <<< "$cluster" >/dev/null; then
    # Preserve other providers and any existing default strategy.
    capacity_config=$(jq -c '.clusters[0] | {
      cluster: .clusterArn,
      capacityProviders: ((.capacityProviders + ["FARGATE"]) | unique),
      defaultCapacityProviderStrategy: (if (.defaultCapacityProviderStrategy | length) > 0
        then .defaultCapacityProviderStrategy else [{capacityProvider: "FARGATE", weight: 1}] end)
    }' <<< "$cluster")
    aws_cli ecs put-cluster-capacity-providers --cli-input-json "$capacity_config" >/dev/null
  fi
fi

cat <<RESULTS
Region: $REGION
Account ID: $account_id
VPC ID: $VPC_ID
Subnet IDs: ${SUBNET_IDS[*]}
ALB security group ID: $ALB_SG
ECS security group ID: $ECS_SG
Load balancer name: $ALB_NAME
Load balancer ARN: $alb_arn
Load balancer DNS: $alb_dns
Load balancer URL: http://$alb_dns
Target group name: $TARGET_GROUP_NAME
Target group ARN: $target_group_arn
Listener ARN: $listener_arn
Cluster name: $CLUSTER_NAME
Cluster ARN: $cluster_arn
RESULTS
