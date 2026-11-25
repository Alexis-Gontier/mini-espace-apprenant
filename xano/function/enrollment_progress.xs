function "enrollment_progress" {
  description = "Progression (0-100, entier) d'un apprenant sur une formation."
  input {
    int user_id
    int course_id
  }
  stack {
    db.query "module" {
      where = $db.module.course_id == $input.course_id
      return = {type: "count"}
    } as $total

    db.query "module_completion" {
      join = {
        module: {
          table: "module"
          type : "inner"
          where: $db.module_completion.module_id == $db.module.id
        }
      }
      where = $db.module_completion.user_id == $input.user_id && $db.module.course_id == $input.course_id
      return = {type: "count"}
    } as $done

    var $progress {
      value = ($total > 0) ? ((($done * 100 / $total)|round:0)|to_int) : 0
    }
  }
  response = $progress
  guid = "p7ArsRul6cQBXI4HXImt71t5aLU"
}
