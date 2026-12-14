#!/bin/sh
set -eu

# Setup steps for working with MiniStack and DynamoDB Local instead of AWS.
# Assumes AWS CLI is installed and both services are running.

echo "Setting AWS environment variables for MiniStack"
echo "AWS_ACCESS_KEY_ID=test"
export AWS_ACCESS_KEY_ID=test
echo "AWS_SECRET_ACCESS_KEY=test"
export AWS_SECRET_ACCESS_KEY=test
# Never inherit a real AWS session token or profile for local setup.
unset AWS_SESSION_TOKEN AWS_SECURITY_TOKEN AWS_PROFILE AWS_DEFAULT_PROFILE
export AWS_EC2_METADATA_DISABLED=true
export AWS_PAGER=''
export AWS_REGION=us-east-1
export AWS_DEFAULT_REGION=us-east-1
echo "AWS_DEFAULT_REGION=us-east-1"

s3_endpoint=${AWS_S3_ENDPOINT_URL:-http://localhost:4566}
dynamodb_endpoint=${AWS_DYNAMODB_ENDPOINT_URL:-http://localhost:8000}

echo 'Waiting for MiniStack S3...'
attempts=0
until aws --endpoint-url="$s3_endpoint" --cli-connect-timeout 2 --cli-read-timeout 2 s3api list-buckets > /dev/null 2>&1; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge 30 ]; then
        echo 'MiniStack S3 did not become ready' >&2
        exit 1
    fi
    sleep 5
done

echo 'MiniStack S3 Ready'

bucket_name=${AWS_S3_BUCKET_NAME:-fragments}
echo "Creating MiniStack S3 bucket: $bucket_name"
if ! aws --endpoint-url="$s3_endpoint" s3api head-bucket --bucket "$bucket_name" 2>/dev/null; then
    aws --endpoint-url="$s3_endpoint" s3api create-bucket --bucket "$bucket_name"
fi

echo 'Waiting for DynamoDB Local...'
attempts=0
until aws --endpoint-url="$dynamodb_endpoint" --cli-connect-timeout 2 --cli-read-timeout 2 dynamodb list-tables > /dev/null 2>&1; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge 30 ]; then
        echo 'DynamoDB Local did not become ready' >&2
        exit 1
    fi
    sleep 5
done

table_name=${AWS_DYNAMODB_TABLE_NAME:-fragments}
echo "Creating DynamoDB-Local DynamoDB table: $table_name"
if ! aws --endpoint-url="$dynamodb_endpoint" dynamodb describe-table --table-name "$table_name" > /dev/null 2>&1; then
aws --endpoint-url="$dynamodb_endpoint" \
dynamodb create-table \
    --table-name "$table_name" \
    --attribute-definitions \
        AttributeName=ownerId,AttributeType=S \
        AttributeName=id,AttributeType=S \
    --key-schema \
        AttributeName=ownerId,KeyType=HASH \
        AttributeName=id,KeyType=RANGE \
    --provisioned-throughput \
        ReadCapacityUnits=10,WriteCapacityUnits=5
fi

aws --endpoint-url="$dynamodb_endpoint" dynamodb wait table-exists --table-name "$table_name"
