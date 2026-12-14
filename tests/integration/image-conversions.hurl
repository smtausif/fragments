# Valid 2x2 image fixtures; all five source formats to all five target formats.

# Source: image/png (96 bytes)
POST http://localhost:8080/v1/fragments
Content-Type: image/png
[BasicAuth]
test-user1@fragments-testing.com: test-password1
file,fixtures/pixel.png;

HTTP/1.1 201
[Captures]
url: header "Location"
created: jsonpath "$.fragment.created"
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.type" == "image/png"
jsonpath "$.fragment.size" == 96

GET {{url}}
Accept: image/png
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/png"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,89504e470d0a1a0a;
bytes == file,fixtures/pixel.png;
header "Content-Length" == "96"

GET {{url}}
Accept: image/jpeg
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/jpeg"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,ffd8ff;

GET {{url}}
Accept: image/webp
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/webp"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,52494646;
bytes contains hex,57454250;

GET {{url}}
Accept: image/avif
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/avif"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes contains hex,6674797061766966;

GET {{url}}
Accept: image/gif
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/gif"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,47494638;

GET {{url}}
Accept: image/*
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
bytes == file,fixtures/pixel.png;
header "Content-Type" == "image/png"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "image/png"
jsonpath "$.fragment.size" == 96
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

# Source: image/jpeg (270 bytes)
POST http://localhost:8080/v1/fragments
Content-Type: image/jpeg
[BasicAuth]
test-user1@fragments-testing.com: test-password1
file,fixtures/pixel.jpeg;

HTTP/1.1 201
[Captures]
url: header "Location"
created: jsonpath "$.fragment.created"
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.type" == "image/jpeg"
jsonpath "$.fragment.size" == 270

GET {{url}}
Accept: image/png
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/png"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,89504e470d0a1a0a;

GET {{url}}
Accept: image/jpeg
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/jpeg"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,ffd8ff;
bytes == file,fixtures/pixel.jpeg;
header "Content-Length" == "270"

GET {{url}}
Accept: image/webp
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/webp"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,52494646;
bytes contains hex,57454250;

GET {{url}}
Accept: image/avif
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/avif"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes contains hex,6674797061766966;

GET {{url}}
Accept: image/gif
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/gif"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,47494638;

GET {{url}}
Accept: image/*
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
bytes == file,fixtures/pixel.jpeg;
header "Content-Type" == "image/jpeg"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "image/jpeg"
jsonpath "$.fragment.size" == 270
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

# Source: image/webp (66 bytes)
POST http://localhost:8080/v1/fragments
Content-Type: image/webp
[BasicAuth]
test-user1@fragments-testing.com: test-password1
file,fixtures/pixel.webp;

HTTP/1.1 201
[Captures]
url: header "Location"
created: jsonpath "$.fragment.created"
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.type" == "image/webp"
jsonpath "$.fragment.size" == 66

GET {{url}}
Accept: image/png
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/png"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,89504e470d0a1a0a;

GET {{url}}
Accept: image/jpeg
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/jpeg"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,ffd8ff;

GET {{url}}
Accept: image/webp
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/webp"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,52494646;
bytes contains hex,57454250;
bytes == file,fixtures/pixel.webp;
header "Content-Length" == "66"

GET {{url}}
Accept: image/avif
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/avif"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes contains hex,6674797061766966;

GET {{url}}
Accept: image/gif
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/gif"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,47494638;

GET {{url}}
Accept: image/*
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
bytes == file,fixtures/pixel.webp;
header "Content-Type" == "image/webp"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "image/webp"
jsonpath "$.fragment.size" == 66
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

# Source: image/avif (285 bytes)
POST http://localhost:8080/v1/fragments
Content-Type: image/avif
[BasicAuth]
test-user1@fragments-testing.com: test-password1
file,fixtures/pixel.avif;

HTTP/1.1 201
[Captures]
url: header "Location"
created: jsonpath "$.fragment.created"
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.type" == "image/avif"
jsonpath "$.fragment.size" == 285

GET {{url}}
Accept: image/png
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/png"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,89504e470d0a1a0a;

GET {{url}}
Accept: image/jpeg
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/jpeg"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,ffd8ff;

GET {{url}}
Accept: image/webp
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/webp"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,52494646;
bytes contains hex,57454250;

GET {{url}}
Accept: image/avif
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/avif"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes contains hex,6674797061766966;
bytes == file,fixtures/pixel.avif;
header "Content-Length" == "285"

GET {{url}}
Accept: image/gif
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/gif"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,47494638;

GET {{url}}
Accept: image/*
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
bytes == file,fixtures/pixel.avif;
header "Content-Type" == "image/avif"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "image/avif"
jsonpath "$.fragment.size" == 285
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

# Source: image/gif (43 bytes)
POST http://localhost:8080/v1/fragments
Content-Type: image/gif
[BasicAuth]
test-user1@fragments-testing.com: test-password1
file,fixtures/pixel.gif;

HTTP/1.1 201
[Captures]
url: header "Location"
created: jsonpath "$.fragment.created"
updated: jsonpath "$.fragment.updated"
[Asserts]
jsonpath "$.fragment.type" == "image/gif"
jsonpath "$.fragment.size" == 43

GET {{url}}
Accept: image/png
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/png"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,89504e470d0a1a0a;

GET {{url}}
Accept: image/jpeg
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/jpeg"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,ffd8ff;

GET {{url}}
Accept: image/webp
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/webp"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,52494646;
bytes contains hex,57454250;

GET {{url}}
Accept: image/avif
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/avif"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes contains hex,6674797061766966;

GET {{url}}
Accept: image/gif
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
header "Content-Type" == "image/gif"
header "Vary" contains "Accept"
header "Content-Length" toInt > 0
bytes startsWith hex,47494638;
bytes == file,fixtures/pixel.gif;
header "Content-Length" == "43"

GET {{url}}
Accept: image/*
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
bytes == file,fixtures/pixel.gif;
header "Content-Type" == "image/gif"

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "image/gif"
jsonpath "$.fragment.size" == 43
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"

DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com: test-password1

HTTP/1.1 204

