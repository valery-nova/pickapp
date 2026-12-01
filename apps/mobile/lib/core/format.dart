String formatMoney(double value, [String currency = 'BOB']) {
  final fixed = value.toStringAsFixed(value == value.roundToDouble() ? 0 : 2);
  return '$currency $fixed';
}

String formatDate(DateTime? value) {
  if (value == null) return '';
  final d = value.toLocal();
  String two(int n) => n.toString().padLeft(2, '0');
  return '${two(d.day)}/${two(d.month)}/${d.year} ${two(d.hour)}:${two(d.minute)}';
}

const orderStatusLabels = <String, String>{
  'pending': 'Pendiente',
  'awaiting_payment': 'Esperando pago',
  'confirmed': 'Confirmado',
  'processing': 'En preparación',
  'shipped': 'Enviado',
  'delivered': 'Entregado',
  'cancelled': 'Cancelado',
  'expired': 'Expirado',
};

/// Mirrors the transition table enforced by the backend.
const orderTransitions = <String, List<String>>{
  'pending': ['awaiting_payment', 'confirmed', 'cancelled', 'expired'],
  'awaiting_payment': ['confirmed', 'cancelled', 'expired'],
  'confirmed': ['processing', 'cancelled'],
  'processing': ['shipped', 'cancelled'],
  'shipped': ['delivered'],
  'delivered': [],
  'cancelled': [],
  'expired': [],
};
