package aggbench.scafi2.modes

sealed abstract class Mode(val name: String)

object Mode {
  case object Verify extends Mode("verify")
  case object Timing extends Mode("timing")
  case object Memory extends Mode("memory")
  case object Comm extends Mode("comm")

  val values: Seq[Mode] = Seq(Verify, Timing, Memory, Comm)

  def fromName(name: String): Option[Mode] = values.find(_.name == name)
}
