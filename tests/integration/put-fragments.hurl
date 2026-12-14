# PUT replaces the entire fragment while preserving its identity and declared type.

POST http://localhost:8080/v1/fragments
Content-Type: text/plain; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`Original fragment`

HTTP/1.1 201
[Captures]
url: header "Location"
id: jsonpath "$.fragment.id"
owner: jsonpath "$.fragment.ownerId"
created: jsonpath "$.fragment.created"
old_updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.size" == 17

PUT {{url}}
Content-Type: text/plain; charset=utf-8
[Options]
delay: 25ms
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`Updated café 😀`

HTTP/1.1 200
[Captures]
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.id" == "{{id}}"
jsonpath "$.fragment.ownerId" == "{{owner}}"
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.type" == "text/plain; charset=utf-8"
jsonpath "$.fragment.size" == 18
jsonpath "$.fragment.updated" != "{{old_updated}}"

GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
body == "Updated café 😀"
header "Content-Length" == "18"
header "Content-Type" == "text/plain; charset=utf-8"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"
jsonpath "$.fragment.size" == 18

PUT {{url}}
Content-Type: application/json
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`{"wrong":"type"}`

HTTP/1.1 400
[Asserts]
jsonpath "$.error.code" == 400

PUT {{url}}
Content-Type: application/octet-stream
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`unsupported`

HTTP/1.1 415
[Asserts]
jsonpath "$.error.code" == 415

GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
body == "Updated café 😀"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.updated" == "{{updated}}"

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204
[Asserts]
body == ""

