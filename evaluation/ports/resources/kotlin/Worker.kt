// The two independent libraries use different APIs. Compile with exactly
// one of Tnorbye.kt and Reaziii.kt and the corresponding library JAR.
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.DataOutputStream

private fun sources(): List<String> {
    val input = BufferedInputStream(System.`in`)
    val result = ArrayList<String>()
    while (true) {
        val header = input.readNBytes(4)
        if (header.isEmpty()) break
        check(header.size == 4) { "Truncated size" }
        var n = 0
        for (i in 3 downTo 0) n = (n shl 8) or (header[i].toInt() and 255)
        check(n >= 0) { "Input exceeds JVM array limit" }
        val bytes = input.readNBytes(n)
        check(bytes.size == n) { "Truncated input" }
        result.add(bytes.decodeToString(throwOnInvalidSequence = true))
    }
    check(result.isNotEmpty()) { "Empty workload" }
    return result
}

fun main(args: Array<String>) {
    val corpus = args.contentEquals(arrayOf("--corpus"))
    val verify = args.contentEquals(arrayOf("--verify"))
    require(args.isEmpty() || corpus || verify) { "Usage: worker [--corpus|--verify]" }
    val texts = sources()
    val draw = renderer(1768478400000L)
    if (corpus || verify) {
        val out = DataOutputStream(BufferedOutputStream(System.out))
        for (text in texts) {
            val svg = try {
                draw(text)
            } catch (e: Exception) {
                if (!corpus || !isRejection(e)) throw e
                out.writeInt(0)
                continue
            }
            check(svg.startsWith("<svg")) { "Malformed SVG" }
            val bytes = svg.toByteArray(Charsets.UTF_8)
            out.writeInt(Integer.reverseBytes(bytes.size))
            out.write(bytes)
        }
        out.flush()
        check(!System.out.checkError()) { "Could not write output" }
        return
    }
    val times = DoubleArray(7)
    var expected = 0L
    for (pass in -3 until times.size) {
        var size = 0L
        val start = System.nanoTime()
        for (text in texts) {
            val svg = draw(text)
            check(svg.isNotEmpty()) { "Empty SVG" }
            size += svg.toByteArray(Charsets.UTF_8).size
        }
        val elapsed = (System.nanoTime() - start) / 1e6
        if (pass == -3) expected = size
        check(size == expected) { "SVG length changed" }
        if (pass >= 0) times[pass] = elapsed
    }
    println("""{"times":${times.joinToString(",", "[", "]")},"bytes":$expected}""")
}
