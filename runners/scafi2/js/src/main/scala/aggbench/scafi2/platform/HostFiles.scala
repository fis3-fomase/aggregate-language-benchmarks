package aggbench.scafi2.platform

import scala.scalajs.js
import scala.scalajs.js.annotation.JSImport

object HostFiles {
  def readText(path: String): String = NodeFs.readFileSync(path, "utf8")
}

@js.native
@JSImport("fs", JSImport.Namespace)
private object NodeFs extends js.Object {
  def readFileSync(path: String, encoding: String): String = js.native
}
