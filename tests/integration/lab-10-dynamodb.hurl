# DynamoDB metadata lifecycle with S3 data. Other files may run concurrently.

POST http://localhost:8080/v1/fragments
Content-Type: application/json
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`{"message":"Lab 10"}`

HTTP/1.1 201
[Captures]
json_url: header "Location"
json_id: jsonpath "$.fragment.id"
json_owner: jsonpath "$.fragment.ownerId"
json_created: jsonpath "$.fragment.created"
json_updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.type" == "application/json"
jsonpath "$.fragment.size" == 20
header "Location" matches /^http:\/\/localhost:8080\/v1\/fragments\/[0-9a-f-]+$/

POST http://localhost:8080/v1/fragments
Content-Type: text/markdown
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`# Lab 10 Markdown`

HTTP/1.1 201
[Captures]
markdown_url: header "Location"
markdown_id: jsonpath "$.fragment.id"
markdown_owner: jsonpath "$.fragment.ownerId"
markdown_created: jsonpath "$.fragment.created"
markdown_updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.type" == "text/markdown"
jsonpath "$.fragment.size" == 17
header "Location" matches /^http:\/\/localhost:8080\/v1\/fragments\/[0-9a-f-]+$/

GET {{json_url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.id" == "{{json_id}}"
jsonpath "$.fragment.ownerId" == "{{json_owner}}"
jsonpath "$.fragment.type" == "application/json"
jsonpath "$.fragment.size" == 20
jsonpath "$.fragment.created" == "{{json_created}}"
jsonpath "$.fragment.updated" == "{{json_updated}}"

GET {{markdown_url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.id" == "{{markdown_id}}"
jsonpath "$.fragment.ownerId" == "{{markdown_owner}}"
jsonpath "$.fragment.type" == "text/markdown"
jsonpath "$.fragment.size" == 17
jsonpath "$.fragment.created" == "{{markdown_created}}"
jsonpath "$.fragment.updated" == "{{markdown_updated}}"

GET http://localhost:8080/v1/fragments
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragments" contains "{{json_id}}"
jsonpath "$.fragments" contains "{{markdown_id}}"

GET http://localhost:8080/v1/fragments?expand=1
[Options]
no-jsonpath-coercion: true
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragments[*].id" contains "{{json_id}}"
jsonpath "$.fragments[*].id" contains "{{markdown_id}}"
jsonpath "$.fragments[?(@.id == '{{json_id}}')].type" contains "application/json"
jsonpath "$.fragments[?(@.id == '{{markdown_id}}')].type" contains "text/markdown"
jsonpath "$.fragments[?(@.id == '{{json_id}}')].ownerId" contains "{{json_owner}}"
jsonpath "$.fragments[?(@.id == '{{json_id}}')].created" contains "{{json_created}}"
jsonpath "$.fragments[?(@.id == '{{json_id}}')].updated" contains "{{json_updated}}"
jsonpath "$.fragments[?(@.id == '{{json_id}}')].size" contains 20
jsonpath "$.fragments[?(@.id == '{{markdown_id}}')].ownerId" contains "{{markdown_owner}}"
jsonpath "$.fragments[?(@.id == '{{markdown_id}}')].created" contains "{{markdown_created}}"
jsonpath "$.fragments[?(@.id == '{{markdown_id}}')].updated" contains "{{markdown_updated}}"
jsonpath "$.fragments[?(@.id == '{{markdown_id}}')].size" contains 17

DELETE {{json_url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204
[Asserts]
body == ""

GET {{json_url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 404
[Asserts]
jsonpath "$.error.code" == 404

GET {{json_url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 404

GET http://localhost:8080/v1/fragments
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragments" not contains "{{json_id}}"
jsonpath "$.fragments" contains "{{markdown_id}}"

GET {{markdown_url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
body == "# Lab 10 Markdown"

GET {{markdown_url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.id" == "{{markdown_id}}"
jsonpath "$.fragment.updated" == "{{markdown_updated}}"

# Cleanup the surviving fragment after proving it is still available.
DELETE {{markdown_url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

