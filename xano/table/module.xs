table "module" {
  auth = false
  schema {
    int id
    timestamp created_at?=now
    int course_id {
      table = "course"
    }
    int position
    text title
    text content
  }
  index = [
    {type: "primary", field: [{name: "id"}]}
    {type: "btree", field: [{name: "course_id"}, {name: "position"}]}
  ]
  guid = "hoP9RpSiLkNF2nuM9yohZi2X0kM"
}
