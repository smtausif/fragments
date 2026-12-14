# Missing/invalid authentication and owner isolation on every protected operation.

POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`Private fragment`

HTTP/1.1 201
[Captures]
url: header "Location"
id: jsonpath "$.fragment.id"
updated: jsonpath "$.fragment.updated"

GET http://localhost:8080/v1/fragments

HTTP/1.1 401

GET {{url}}

HTTP/1.1 401

GET {{url}}/metadata

HTTP/1.1 401

POST http://localhost:8080/v1/fragments
Content-Type: text/plain
`new`

HTTP/1.1 401

PUT {{url}}
Content-Type: text/plain
`changed`

HTTP/1.1 401

DELETE {{url}}

HTTP/1.1 401

GET http://localhost:8080/v1/fragments
[BasicAuth]
test-user1@fragments-testing.com: wrong-password

HTTP/1.1 401

GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com: wrong-password

HTTP/1.1 401

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: wrong-password

HTTP/1.1 401

POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com: wrong-password
`new`

HTTP/1.1 401

PUT {{url}}
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com: wrong-password
`changed`

HTTP/1.1 401

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: wrong-password

HTTP/1.1 401

GET {{url}}
[BasicAuth]
test-user2@fragments-testing: test-password2

HTTP/1.1 404
[Asserts]
jsonpath "$.error.code" == 404

GET {{url}}/metadata
[BasicAuth]
test-user2@fragments-testing: test-password2

HTTP/1.1 404
[Asserts]
jsonpath "$.error.code" == 404

PUT {{url}}
Content-Type: text/plain
[BasicAuth]
test-user2@fragments-testing: test-password2
`changed`

HTTP/1.1 404
[Asserts]
jsonpath "$.error.code" == 404

DELETE {{url}}
[BasicAuth]
test-user2@fragments-testing: test-password2

HTTP/1.1 404
[Asserts]
jsonpath "$.error.code" == 404

GET http://localhost:8080/v1/fragments
[BasicAuth]
test-user2@fragments-testing: test-password2

HTTP/1.1 200
[Asserts]
jsonpath "$.fragments" not contains "{{id}}"

GET http://localhost:8080/v1/fragments?expand=1
[Options]
no-jsonpath-coercion: true
[BasicAuth]
test-user2@fragments-testing: test-password2

HTTP/1.1 200
[Asserts]
jsonpath "$.fragments[*].id" not contains "{{id}}"

GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
body == "Private fragment"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.updated" == "{{updated}}"

GET http://localhost:8080/v1/fragments/00000000-0000-0000-0000-000000000000
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 404

GET http://localhost:8080/v1/fragments/00000000-0000-0000-0000-000000000000/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 404

PUT http://localhost:8080/v1/fragments/00000000-0000-0000-0000-000000000000
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`new`

HTTP/1.1 404

DELETE http://localhost:8080/v1/fragments/00000000-0000-0000-0000-000000000000
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 404

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204
[Asserts]
body == ""

