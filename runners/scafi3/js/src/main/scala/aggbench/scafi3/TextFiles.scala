package aggbench.scafi3

import scala.scalajs.js
import scala.scalajs.js.annotation.JSImport

object TextFiles:
  def read(path: String): String = NodeFs.readFileSync(path, "utf8")

  @js.native
  @JSImport("node:fs", JSImport.Namespace)
  private object NodeFs extends js.Object:
    def readFileSync(path: String, encoding: String): String = js.native
