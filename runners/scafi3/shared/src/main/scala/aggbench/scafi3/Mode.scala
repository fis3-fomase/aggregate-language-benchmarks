package aggbench.scafi3

/** Measurement protocols of the runner contract. */
enum Mode(val id: String):
  case Verify extends Mode("verify")
  case Timing extends Mode("timing")
  case Memory extends Mode("memory")
  case Comm extends Mode("comm")

object Mode:
  def withId(id: String): Option[Mode] = values.find(_.id == id)
