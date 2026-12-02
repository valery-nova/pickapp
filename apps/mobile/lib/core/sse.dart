import 'dart:async';
import 'dart:convert';

class SseMessage {
  const SseMessage({required this.event, required this.data});

  final String event;
  final String data;
}

/// Parses a `text/event-stream` byte stream into messages. Comment lines (`:`)
/// are ignored; a blank line ends a message.
Stream<SseMessage> parseSse(Stream<List<int>> bytes) async* {
  var event = 'message';
  final data = <String>[];
  await for (final line
      in bytes.transform(utf8.decoder).transform(const LineSplitter())) {
    if (line.isEmpty) {
      if (data.isNotEmpty) {
        yield SseMessage(event: event, data: data.join('\n'));
      }
      event = 'message';
      data.clear();
    } else if (line.startsWith(':')) {
      continue;
    } else {
      final index = line.indexOf(':');
      final field = index < 0 ? line : line.substring(0, index);
      var value = index < 0 ? '' : line.substring(index + 1);
      if (value.startsWith(' ')) value = value.substring(1);
      if (field == 'event') {
        event = value;
      } else if (field == 'data') {
        data.add(value);
      }
    }
  }
}
