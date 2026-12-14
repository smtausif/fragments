# Accept quality, specificity, client order, exclusion and extension interaction.

POST http://localhost:8080/v1/fragments
Content-Type: text/markdown
[BasicAuth]
test-user1@fragments-testing.com: test-password1
`**Hello**`

HTTP/1.1 201
[Captures]
url: header "Location"
id: jsonpath "$.fragment.id"

GET {{url}}
Accept: */*
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/markdown; charset=utf-8"
header "Vary" contains "Accept"
body == "**Hello**"

GET {{url}}
Accept: text/*
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/markdown; charset=utf-8"
header "Vary" contains "Accept"
body == "**Hello**"

GET {{url}}
Accept: text/html; charset=us-ascii
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/html; charset=utf-8"
header "Vary" contains "Accept"
body == "<p><strong>Hello</strong></p>\n"

GET {{url}}
Accept: text/html;q=0.1,text/plain;q=0.9
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/plain; charset=utf-8"
header "Vary" contains "Accept"
body == "Hello"

GET {{url}}
Accept: text/*;q=0.8,text/html;q=0.8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/html; charset=utf-8"
header "Vary" contains "Accept"
body == "<p><strong>Hello</strong></p>\n"

GET {{url}}
Accept: text/plain;q=0.8,text/html;q=0.8
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/plain; charset=utf-8"
header "Vary" contains "Accept"
body == "Hello"

GET {{url}}
Accept: text/html;q=0,text/plain;q=0.5
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "text/plain; charset=utf-8"
header "Vary" contains "Accept"
body == "Hello"

GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
body == "**Hello**"

GET {{url}}
Accept: image/png
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 406
[Asserts]
jsonpath "$.error.code" == 406
header "Vary" contains "Accept"

GET {{url}}
Accept: text/html;q=0
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 406
[Asserts]
jsonpath "$.error.code" == 406
header "Vary" contains "Accept"

GET {{url}}
Accept: */*;q=0
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 406
[Asserts]
jsonpath "$.error.code" == 406
header "Vary" contains "Accept"

GET {{url}}.html
Accept: text/html
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
body == "<p><strong>Hello</strong></p>\n"

GET {{url}}.txt
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
body == "Hello"

GET {{url}}.html
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 406

GET {{url}}.png
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 415

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

