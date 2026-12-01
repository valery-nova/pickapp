import 'package:flutter/widgets.dart';

import 'models.dart';

/// Video side of a LIVE. The UI depends on this interface; the provider
/// (LiveKit today) lives in features/live/livekit_video.dart.
abstract class LiveVideoSession extends ChangeNotifier {
  bool get connected;

  /// Hosts publish camera and microphone, viewers only subscribe.
  Future<void> connect(LiveToken token);

  Widget buildView(BuildContext context);

  Future<void> disconnect();
}
