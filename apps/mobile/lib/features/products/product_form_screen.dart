import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import '../../core/models.dart';
import '../../core/repository.dart';
import '../../core/widgets.dart';

/// Create a product. A photo can be turned into a draft by the AI; the
/// entrepreneur always reviews and confirms every field before saving.
class ProductFormScreen extends StatefulWidget {
  const ProductFormScreen({super.key});

  @override
  State<ProductFormScreen> createState() => _ProductFormScreenState();
}

class _ProductFormScreenState extends State<ProductFormScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _description = TextEditingController();
  final _category = TextEditingController();
  final _tags = TextEditingController();
  final _price = TextEditingController();
  final _stock = TextEditingController(text: '0');
  final _hint = TextEditingController();

  XFile? _image;
  List<int>? _imageBytes;
  ProductDraft? _draft;
  bool _publish = true;
  bool _drafting = false;
  bool _saving = false;

  @override
  void dispose() {
    for (final c in [
      _name,
      _description,
      _category,
      _tags,
      _price,
      _stock,
      _hint
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  String get _mime {
    final name = (_image?.name ?? '').toLowerCase();
    if (name.endsWith('.png')) return 'image/png';
    if (name.endsWith('.webp')) return 'image/webp';
    return 'image/jpeg';
  }

  Future<void> _pickImage() async {
    final file = await ImagePicker().pickImage(
        source: ImageSource.gallery, maxWidth: 1600, imageQuality: 85);
    if (file == null) return;
    final bytes = await file.readAsBytes();
    if (!mounted) return;
    setState(() {
      _image = file;
      _imageBytes = bytes;
      _draft = null;
    });
  }

  Future<void> _generateDraft() async {
    final bytes = _imageBytes;
    final image = _image;
    if (bytes == null || image == null) return;
    setState(() => _drafting = true);
    final repo = context.read<PickappRepository>();
    try {
      final draft = await repo.draftProduct(bytes, image.name, _mime,
          description: _hint.text.trim());
      if (!mounted) return;
      setState(() {
        _draft = draft;
        _name.text = draft.name;
        _description.text = draft.description;
        _category.text = draft.category;
        _tags.text = draft.tags.join(', ');
        if (draft.suggestedPrice != null) {
          _price.text = draft.suggestedPrice!.toString();
        }
      });
    } on Object catch (error) {
      if (mounted) showSnack(context, errorMessage(error));
    } finally {
      if (mounted) setState(() => _drafting = false);
    }
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _saving = true);
    final repo = context.read<PickappRepository>();
    try {
      String? imageUrl;
      if (_imageBytes != null && _image != null) {
        imageUrl = await repo.uploadImage(_imageBytes!, _image!.name, _mime);
      }
      final tags = _tags.text
          .split(',')
          .map((t) => t.trim())
          .where((t) => t.isNotEmpty)
          .toList();
      await repo.createProduct({
        'name': _name.text.trim(),
        'description': _description.text.trim(),
        'category': _category.text.trim(),
        'tags': tags,
        'price': double.parse(_price.text.trim().replaceAll(',', '.')),
        'initial_stock': int.tryParse(_stock.text.trim()) ?? 0,
        'status': _publish ? 'published' : 'draft',
        'ai_generated': _draft != null,
        if (imageUrl != null) 'image_url': imageUrl,
      });
      if (mounted) Navigator.of(context).pop(true);
    } on Object catch (error) {
      if (mounted) showSnack(context, errorMessage(error));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final draft = _draft;
    return Scaffold(
      appBar: AppBar(title: const Text('Nuevo producto')),
      body: Form(
        key: _form,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            InkWell(
              onTap: _pickImage,
              child: Container(
                height: 160,
                decoration: BoxDecoration(
                  border:
                      Border.all(color: Theme.of(context).colorScheme.outline),
                  borderRadius: BorderRadius.circular(12),
                ),
                alignment: Alignment.center,
                child: _imageBytes == null
                    ? const Column(mainAxisSize: MainAxisSize.min, children: [
                        Icon(Icons.add_a_photo_outlined),
                        Text('Agregar foto')
                      ])
                    : ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: Image.memory(Uint8List.fromList(_imageBytes!),
                            fit: BoxFit.cover,
                            width: double.infinity,
                            height: 160),
                      ),
              ),
            ),
            if (_imageBytes != null) ...[
              const SizedBox(height: 8),
              TextField(
                controller: _hint,
                decoration: const InputDecoration(
                    labelText: 'Pista para la IA (opcional)',
                    border: OutlineInputBorder()),
              ),
              const SizedBox(height: 8),
              FilledButton.tonalIcon(
                onPressed: _drafting ? null : _generateDraft,
                icon: const Icon(Icons.auto_awesome),
                label:
                    Text(_drafting ? 'Generando...' : 'Generar ficha con IA'),
              ),
            ],
            if (draft != null && draft.warnings.isNotEmpty)
              Card(
                color: Theme.of(context).colorScheme.tertiaryContainer,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                          'Revisa estos datos (confianza ${draft.confidence}):'),
                      for (final warning in draft.warnings) Text('• $warning'),
                    ],
                  ),
                ),
              ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _name,
              decoration: const InputDecoration(
                  labelText: 'Nombre', border: OutlineInputBorder()),
              validator: (v) =>
                  (v == null || v.trim().length < 2) ? 'Mínimo 2 letras' : null,
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _description,
              maxLines: 4,
              decoration: const InputDecoration(
                  labelText: 'Descripción', border: OutlineInputBorder()),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _category,
              decoration: const InputDecoration(
                  labelText: 'Categoría', border: OutlineInputBorder()),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _tags,
              decoration: const InputDecoration(
                  labelText: 'Etiquetas (separadas por coma)',
                  border: OutlineInputBorder()),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _price,
                    keyboardType:
                        const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(
                        labelText: 'Precio (BOB)',
                        border: OutlineInputBorder()),
                    validator: (v) {
                      final value = double.tryParse(
                          (v ?? '').trim().replaceAll(',', '.'));
                      return (value == null || value < 0)
                          ? 'Precio inválido'
                          : null;
                    },
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _stock,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Stock inicial',
                        border: OutlineInputBorder()),
                    validator: (v) => int.tryParse((v ?? '').trim()) == null
                        ? 'Número entero'
                        : null,
                  ),
                ),
              ],
            ),
            SwitchListTile(
              value: _publish,
              onChanged: (value) => setState(() => _publish = value),
              title: const Text('Publicar en la tienda'),
              contentPadding: EdgeInsets.zero,
            ),
            const SizedBox(height: 8),
            FilledButton(
                onPressed: _saving ? null : _save,
                child: Text(_saving ? 'Guardando...' : 'Guardar producto')),
          ],
        ),
      ),
    );
  }
}
