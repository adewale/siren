import 'dart:io';
import 'dart:convert';
import 'package:pele_dart/pele_dart.dart';

Future<void> main() async {
  await for (final line in stdin.transform(utf8.decoder).transform(const LineSplitter())) {
    final request = jsonDecode(line);
    try {
      final result = render(request['source'], RenderOptions(
        now: request['now'],
        outputMode: SvgOutputMode.cssVariables,
      ));
      stdout.writeln(jsonEncode({'svg': result.svg}));
    } on PeleError catch (error) {
      stdout.writeln(jsonEncode({'error': error.code}));
    } catch (error) {
      stdout.writeln(jsonEncode({'fault': error.toString()}));
    }
  }
}
