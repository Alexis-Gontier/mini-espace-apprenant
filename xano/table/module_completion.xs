table "module_completion" {
  auth = false
  schema {
    int id
    int user_id {
      table = "user"
    }
    int module_id {
      table = "module"
    }
    timestamp completed_at?=now
  }
  index = [
    {type: "primary", field: [{name: "id"}]}
    {type: "btree|unique", field: [{name: "user_id"}, {name: "module_id"}]}
  ]
  guid = "zgX3mJNtelNNK_zQtTsI9kWNo1U"
}
