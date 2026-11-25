query "auth/me" verb=GET {
  api_group = "app"
  auth = "user"
  input {
  }
  stack {
    db.get "user" {
      field_name = "id"
      field_value = $auth.id
    } as $user
  }
  response = {
    id        : $user.id
    email     : $user.email
    first_name: $user.first_name
    last_name : $user.last_name
  }
  guid = "iDwqfiWeOlXmivTGVfJhZDy_EUM"
}
