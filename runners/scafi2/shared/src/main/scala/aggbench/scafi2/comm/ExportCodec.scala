package aggbench.scafi2.comm

import java.io.{ByteArrayOutputStream, DataOutputStream}

import aggbench.scafi2.programs.ScafiIncarnation._

/** Compact binary encoding of a ScaFi 2 export (ScaFi 2 has no wire serializer of its own).
  *
  * Big-endian, `java.io.DataOutputStream` primitives:
  * {{{
  * message := sender:int32 entryCount:uint16 entry*
  * entry   := slotCount:uint16 slot* value         -- slots from the root to the leaf
  * slot    := 0x01 index:int32                     -- Nbr
  *          | 0x02 index:int32                     -- Rep
  *          | 0x03 index:int32 functionId:value    -- FunCall
  *          | 0x04 index:int32                     -- FoldHood
  *          | 0x05 key:value                       -- Scope (align)
  * value   := 0x01 float64                         -- any number
  *          | 0x02 uint8                           -- boolean
  *          | 0x03 utf                             -- string (uint16 length + modified UTF-8)
  *          | 0x04 length:int32 float64*           -- vector of doubles
  * }}}
  * Every number is a float64 because Scala.js cannot tell an `Int` from an integral `Double`, and
  * message sizes must not depend on the platform.
  */
object ExportCodec {
  val WireFormat: String = "scafi2-export-binary"

  private val MaxUnsignedShort = 0xffff
  private val InitialCapacity = 256

  private object SlotTag {
    val Nbr = 1
    val Rep = 2
    val FunCall = 3
    val FoldHood = 4
    val Scope = 5
  }

  private object ValueTag {
    val Number = 1
    val Boolean = 2
    val Text = 3
    val Doubles = 4
  }

  def encode(sender: Int, message: EXPORT): Array[Byte] = {
    val buffer = new ByteArrayOutputStream(InitialCapacity)
    val output = new DataOutputStream(buffer)
    output.writeInt(sender)
    writeCount(output, message.paths.size)
    message.paths.foreach { case (path, value) => writeEntry(output, path, value) }
    output.flush()
    buffer.toByteArray
  }

  private def writeEntry(output: DataOutputStream, path: Path, value: Any): Unit = {
    val slotsFromRoot = path.path.reverse
    writeCount(output, slotsFromRoot.size)
    slotsFromRoot.foreach(writeSlot(output, _))
    writeValue(output, value)
  }

  private def writeSlot(output: DataOutputStream, slot: Slot): Unit = slot match {
    case Nbr(index) => writeIndexed(output, SlotTag.Nbr, index)
    case Rep(index) => writeIndexed(output, SlotTag.Rep, index)
    case FoldHood(index) => writeIndexed(output, SlotTag.FoldHood, index)
    case FunCall(index, functionId) =>
      writeIndexed(output, SlotTag.FunCall, index)
      writeValue(output, functionId)
    case Scope(key) =>
      output.writeByte(SlotTag.Scope)
      writeValue(output, key)
  }

  private def writeIndexed(output: DataOutputStream, tag: Int, index: Int): Unit = {
    output.writeByte(tag)
    output.writeInt(index)
  }

  private def writeValue(output: DataOutputStream, value: Any): Unit = value match {
    case number: Int => writeNumber(output, number.toDouble)
    case number: Double => writeNumber(output, number)
    case flag: Boolean =>
      output.writeByte(ValueTag.Boolean)
      output.writeBoolean(flag)
    case text: String =>
      output.writeByte(ValueTag.Text)
      output.writeUTF(text)
    case vector: Array[Double] =>
      output.writeByte(ValueTag.Doubles)
      output.writeInt(vector.length)
      vector.foreach(output.writeDouble)
    case other =>
      throw new IllegalArgumentException(s"no wire encoding for export value $other")
  }

  private def writeNumber(output: DataOutputStream, number: Double): Unit = {
    output.writeByte(ValueTag.Number)
    output.writeDouble(number)
  }

  private def writeCount(output: DataOutputStream, count: Int): Unit = {
    require(count <= MaxUnsignedShort, s"$count items do not fit the uint16 count field")
    output.writeShort(count)
  }
}
