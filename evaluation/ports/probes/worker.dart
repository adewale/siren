// Native comparison adapter for tkinnis/pele_dart.
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:pele_dart/pele_dart.dart';

Future<List<String>> readSources() async {
  final data = BytesBuilder();
  await for (final bytes in stdin) {
    data.add(bytes);
  }
  final bytes = data.takeBytes();
  final sizes = ByteData.sublistView(bytes);
  final texts = <String>[];
  var pos = 0;
  while (pos < bytes.length) {
    final n = sizes.getUint32(pos, Endian.little);
    pos += 4;
    final payload = Uint8List.sublistView(bytes, pos, pos + n);
    // Utf8Decoder removes one initial byte-order mark.
    final bom =
        n >= 3 && payload[0] == 239 && payload[1] == 187 && payload[2] == 191;
    texts.add((bom ? '\uFEFF' : '') + utf8.decode(payload));
    pos += n;
  }
  if (texts.isEmpty) throw StateError('Empty workload');
  return texts;
}

Future<void> main(List<String> args) async {
  final verify = args.length == 1 && args.single == '--verify';
  if (args.isNotEmpty && !verify) throw ArgumentError('usage: dart [--verify]');
  final texts = await readSources();
  final options = RenderOptions(
    now: 1768478400000,
    outputMode: SvgOutputMode.cssVariables,
  );
  Uint8List draw(String text) {
    final svg = render(text, options).svg;
    if (svg.isEmpty) throw StateError('Empty SVG');
    return utf8.encode(svg);
  }

  if (verify) {
    for (final text in texts) {
      final svg = draw(text);
      final header = ByteData(4)..setUint32(0, svg.length, Endian.little);
      stdout.add(header.buffer.asUint8List());
      stdout.add(svg);
    }
    await stdout.flush();
    return;
  }
  final watch = Stopwatch();
  final times = <double>[];
  int? expected;
  for (var pass = -3; pass < 7; pass++) {
    var total = 0;
    watch.reset();
    watch.start();
    for (final text in texts) {
      total += draw(text).length;
    }
    watch.stop();
    expected ??= total;
    if (total != expected) throw StateError('SVG length changed');
    if (pass >= 0) times.add(1000 * watch.elapsedTicks / watch.frequency);
  }
  stdout.writeln(jsonEncode({'times': times, 'bytes': expected}));
}
