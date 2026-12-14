# All required text, JSON and YAML formats and Accept conversions.

# Source: text/plain
POST http://localhost:8080/v1/fragments
Content-Type: text/plain; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`café`

HTTP/1.1 201
[Captures]
url: header "Location"
created: jsonpath "$.fragment.created"
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.type" == "text/plain; charset=utf-8"
jsonpath "$.fragment.size" == 5

GET {{url}}
Accept: text/plain; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/plain; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "5"
body == "café"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "text/plain; charset=utf-8"
jsonpath "$.fragment.size" == 5
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

# Source: text/markdown
POST http://localhost:8080/v1/fragments
Content-Type: text/markdown; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`**Hello**`

HTTP/1.1 201
[Captures]
url: header "Location"
created: jsonpath "$.fragment.created"
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.type" == "text/markdown; charset=utf-8"
jsonpath "$.fragment.size" == 9

GET {{url}}
Accept: text/markdown; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/markdown; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "9"
body == "**Hello**"

GET {{url}}
Accept: text/html; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/html; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "30"
body == "<p><strong>Hello</strong></p>\n"

GET {{url}}
Accept: text/plain; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/plain; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "5"
body == "Hello"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "text/markdown; charset=utf-8"
jsonpath "$.fragment.size" == 9
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

# Source: text/html
POST http://localhost:8080/v1/fragments
Content-Type: text/html; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`<p>Hello &amp; <b>world</b></p>`

HTTP/1.1 201
[Captures]
url: header "Location"
created: jsonpath "$.fragment.created"
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.type" == "text/html; charset=utf-8"
jsonpath "$.fragment.size" == 31

GET {{url}}
Accept: text/html; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/html; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "31"
body == "<p>Hello &amp; <b>world</b></p>"

GET {{url}}
Accept: text/plain; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/plain; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "13"
body == "Hello & world"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "text/html; charset=utf-8"
jsonpath "$.fragment.size" == 31
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

# Source: text/csv
POST http://localhost:8080/v1/fragments
Content-Type: text/csv; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1
hex,6e616d652c6e6f74650a4164612c2268656c6c6f2c20776f726c6422;

HTTP/1.1 201
[Captures]
url: header "Location"
created: jsonpath "$.fragment.created"
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.type" == "text/csv; charset=utf-8"
jsonpath "$.fragment.size" == 28

GET {{url}}
Accept: text/csv; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/csv; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "28"
body == "name,note\nAda,\"hello, world\""

GET {{url}}
Accept: text/plain; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/plain; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "28"
body == "name,note\nAda,\"hello, world\""

GET {{url}}
Accept: application/json; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "application/json; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "38"
body == "[{\"name\":\"Ada\",\"note\":\"hello, world\"}]"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "text/csv; charset=utf-8"
jsonpath "$.fragment.size" == 28
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

# Source: application/json
POST http://localhost:8080/v1/fragments
Content-Type: application/json; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`{"name":"Ada"}`

HTTP/1.1 201
[Captures]
url: header "Location"
created: jsonpath "$.fragment.created"
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.type" == "application/json; charset=utf-8"
jsonpath "$.fragment.size" == 14

GET {{url}}
Accept: application/json; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "application/json; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "14"
body == "{\"name\":\"Ada\"}"

GET {{url}}
Accept: application/yaml; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "application/yaml; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "10"
body == "name: Ada\n"

GET {{url}}
Accept: text/plain; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/plain; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "14"
body == "{\"name\":\"Ada\"}"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "application/json; charset=utf-8"
jsonpath "$.fragment.size" == 14
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

# Source: application/yaml
POST http://localhost:8080/v1/fragments
Content-Type: application/yaml; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1
hex,6e616d653a204164610a;

HTTP/1.1 201
[Captures]
url: header "Location"
created: jsonpath "$.fragment.created"
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.type" == "application/yaml; charset=utf-8"
jsonpath "$.fragment.size" == 10

GET {{url}}
Accept: application/yaml; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "application/yaml; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "10"
body == "name: Ada\n"

GET {{url}}
Accept: text/plain; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/plain; charset=utf-8"
header "Vary" contains "Accept"
header "Content-Length" == "10"
body == "name: Ada\n"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "application/yaml; charset=utf-8"
jsonpath "$.fragment.size" == 10
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

