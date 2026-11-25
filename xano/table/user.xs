table "user" {
  auth = true
  schema {
    int id
    timestamp created_at?=now
    email email filters=trim|lower
    text first_name filters=trim
    text last_name filters=trim
    password? password?
    text? activation_token?
    timestamp? activation_expires_at?
    text? airtable_record_id?
  }
  index = [
    {type: "primary", field: [{name: "id"}]}
    {type: "btree|unique", field: [{name: "email"}]}
    {type: "btree", field: [{name: "activation_token"}]}
  ]
  guid = "oCt-a97--3yfYsXnKJCeAzXEmAA"
}
