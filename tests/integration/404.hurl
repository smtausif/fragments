# Test a route that does not exist
GET http://localhost:8080/no-such-route

# We expect an HTTP 404 Not Found response
HTTP/1.1 404