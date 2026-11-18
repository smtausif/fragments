# Test POST with an unsupported Content-Type
POST http://localhost:8080/v1/fragments
Content-Type: application/octet-stream
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`Unsupported fragment data`

# Expect HTTP 415 Unsupported Media Type
HTTP/1.1 415