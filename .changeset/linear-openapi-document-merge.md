---
"@logto/core": patch
---

speed up the OpenAPI document endpoints

`/api/swagger.json` and `/api/.well-known/{management,experience,user}.openapi.json` merged their supplement documents in quadratic time, which held up every other request served by the same instance for a second or more. They are now assembled in linear time, about 10 times faster for `/api/swagger.json`, and the returned documents are unchanged.
