import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

const navy = Color(0xFF1B2A4B);
const gold = Color(0xFFC9A227);
const apiBaseOverride = String.fromEnvironment('API_BASE');
String get apiBase {
  if (apiBaseOverride.isNotEmpty) return apiBaseOverride;
  // Chrome/web runs on the host, while 10.0.2.2 is reserved for Android emulators.
  if (kIsWeb) return 'http://127.0.0.1:8000';
  return 'http://10.0.2.2:8000';
}
const callCooldown = Duration(hours: 2);

void main() => runApp(const IbaChicAdmin());

class IbaChicAdmin extends StatelessWidget {
  const IbaChicAdmin({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'IbaChic Admin',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          useMaterial3: true,
          scaffoldBackgroundColor: const Color(0xFFF7F4EE),
          colorScheme: ColorScheme.fromSeed(seedColor: navy, primary: navy, secondary: gold),
          appBarTheme: const AppBarTheme(backgroundColor: Color(0xFFF7F4EE), foregroundColor: navy, elevation: 0, surfaceTintColor: Colors.transparent),
          cardTheme: CardThemeData(color: Colors.white, elevation: 0, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18), side: const BorderSide(color: Color(0xFFE9E2D4)))),
          navigationBarTheme: NavigationBarThemeData(backgroundColor: Colors.white, indicatorColor: const Color(0xFFF0E6C8), labelTextStyle: WidgetStateProperty.resolveWith((states) => TextStyle(fontSize: 12, fontWeight: states.contains(WidgetState.selected) ? FontWeight.w700 : FontWeight.w500, color: states.contains(WidgetState.selected) ? navy : const Color(0xFF626C81)))),
        ),
        home: const AdminHome(),
      );
}

class AdminHome extends StatefulWidget {
  const AdminHome({super.key});
  @override
  State<AdminHome> createState() => _AdminHomeState();
}
class _AdminHomeState extends State<AdminHome> {
  int tab = 0;
  bool authenticated = false;
  bool checkingAuth = true;
  @override void initState() { super.initState(); _checkAuth(); }
  Future<void> _checkAuth() async { final prefs = await SharedPreferences.getInstance(); if (mounted) setState(() { authenticated = (prefs.getString('admin_token') ?? '').isNotEmpty; checkingAuth = false; }); }
  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(child: checkingAuth ? const Center(child: CircularProgressIndicator()) : authenticated ? IndexedStack(index: tab, children: const [OrdersPage(), ProductsPage(), TrashPage()]) : AdminLogin(onLoggedIn: () => setState(() => authenticated = true))),
    bottomNavigationBar: authenticated ? NavigationBar(selectedIndex: tab, onDestinationSelected: (value) => setState(() => tab = value), destinations: const [NavigationDestination(icon: Icon(Icons.receipt_long), label: 'Commandes'), NavigationDestination(icon: Icon(Icons.inventory_2_outlined), label: 'Produits'), NavigationDestination(icon: Icon(Icons.delete_outline), label: 'Corbeille')]) : null,
  );
}

class AdminLogin extends StatefulWidget { const AdminLogin({super.key, required this.onLoggedIn}); final VoidCallback onLoggedIn; @override State<AdminLogin> createState() => _AdminLoginState(); }
class _AdminLoginState extends State<AdminLogin> {
  final username = TextEditingController(); final password = TextEditingController(); bool busy = false; bool hidePassword = true; String? error;
  @override void dispose() { username.dispose(); password.dispose(); super.dispose(); }
  Future<void> login() async {
    setState(() { busy = true; error = null; });
    try {
      final response = await http.post(Uri.parse('$apiBase/api/auth/login/'), headers: {'Content-Type': 'application/json'}, body: jsonEncode({'username': username.text.trim(), 'password': password.text}));
      if (response.statusCode != 200) throw Exception('Nom d’utilisateur ou mot de passe incorrect.');
      final data = jsonDecode(response.body) as Map<String, dynamic>; final prefs = await SharedPreferences.getInstance(); await prefs.setString('admin_token', data['token'].toString());
      widget.onLoggedIn();
    } catch (e) { setState(() => error = e.toString().replaceFirst('Exception: ', '')); }
    finally { if (mounted) setState(() => busy = false); }
  }
  @override Widget build(BuildContext context) => Center(child: SingleChildScrollView(padding: const EdgeInsets.all(24), child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 420), child: Card(child: Padding(padding: const EdgeInsets.all(24), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.storefront, color: gold, size: 42), const SizedBox(height: 12), const Text('IbaChic', textAlign: TextAlign.center, style: TextStyle(color: navy, fontSize: 27, fontWeight: FontWeight.w800)), const SizedBox(height: 4), const Text('Connexion administrateur', textAlign: TextAlign.center), const SizedBox(height: 24), TextField(controller: username, textInputAction: TextInputAction.next, decoration: const InputDecoration(labelText: 'Nom d’utilisateur', prefixIcon: Icon(Icons.person_outline), border: OutlineInputBorder())), const SizedBox(height: 14), TextField(controller: password, obscureText: hidePassword, onSubmitted: (_) => login(), decoration: InputDecoration(labelText: 'Mot de passe', prefixIcon: const Icon(Icons.lock_outline), border: const OutlineInputBorder(), suffixIcon: IconButton(onPressed: () => setState(() => hidePassword = !hidePassword), icon: Icon(hidePassword ? Icons.visibility : Icons.visibility_off)))), if (error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(error!, style: const TextStyle(color: Colors.red))), const SizedBox(height: 18), FilledButton(onPressed: busy ? null : login, child: Padding(padding: const EdgeInsets.all(12), child: Text(busy ? 'Connexion…' : 'Se connecter')))]))))));
}

class ProductsPage extends StatefulWidget { const ProductsPage({super.key}); @override State<ProductsPage> createState() => _ProductsPageState(); }
class _ProductsPageState extends State<ProductsPage> {
  List<dynamic> products = []; final Set<int> selected = {}; bool loading = true; bool deleting = false; String? error; String query = '';
  @override void initState() { super.initState(); load(); }
  Future<String> _token() async => (await SharedPreferences.getInstance()).getString('admin_token') ?? '';
  Future<void> load() async {
    setState(() { loading = true; error = null; });
    try { final r = await http.get(Uri.parse('$apiBase/api/produits/')); if (r.statusCode != 200) throw Exception('Erreur serveur (${r.statusCode}).'); final d = jsonDecode(r.body); products = d is List ? d : (d['results'] as List? ?? []); }
    catch (e) { error = e.toString().replaceFirst('Exception: ', ''); }
    if (mounted) setState(() { loading = false; selected.clear(); });
  }
  Future<void> deleteSelected() async {
    final ok = await showDialog<bool>(context: context, builder: (c) => AlertDialog(title: const Text('Supprimer les produits ?'), content: Text('Cette action supprimera définitivement ${selected.length} produit(s).'), actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Annuler')), FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('Supprimer'))]));
    if (ok != true) return;
    setState(() => deleting = true); final token = await _token(); int failed = 0;
    for (final id in selected.toList()) { final r = await http.delete(Uri.parse('$apiBase/api/produits/$id/'), headers: {'Authorization': 'Token $token'}); if (r.statusCode >= 300) failed++; }
    if (mounted) { ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(failed == 0 ? 'Produits supprimés.' : '$failed suppression(s) impossible(s).'))); setState(() => deleting = false); await load(); }
  }
  Future<void> deleteOne(int id) async { setState(() => deleting = true); final token = await _token(); final r = await http.delete(Uri.parse('$apiBase/api/produits/$id/'), headers: {'Authorization': 'Token $token'}); if (mounted) { setState(() => deleting = false); if (r.statusCode >= 300) { _message('Suppression impossible.'); } else { await load(); } } }
  void _message(String text) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  Future<void> editProduct([Map<String,dynamic>? product]) async { final saved = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, useSafeArea: true, backgroundColor: Colors.transparent, builder: (_) => ProductEditor(product: product)); if (saved == true) load(); }
  @override
  Widget build(BuildContext context) {
    final shown = products.where((p) => '${p['name']} ${p['mat']}'.toLowerCase().contains(query.toLowerCase())).toList();
    return Scaffold(
      appBar: AppBar(toolbarHeight: 82, title: const Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [Text('ESPACE ADMINISTRATION', style: TextStyle(color: Color(0xFF9A6B08), fontSize: 11, letterSpacing: 1.1, fontWeight: FontWeight.w700)), Text('Produits', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 26, color: navy))]), actions: [Padding(padding: const EdgeInsets.only(right: 14), child: CircleAvatar(backgroundColor: const Color(0xFFF0E8D4), child: IconButton(onPressed: load, icon: const Icon(Icons.refresh, color: navy))))]),
      floatingActionButton: FloatingActionButton.extended(onPressed: () => editProduct(), backgroundColor: navy, foregroundColor: Colors.white, icon: const Icon(Icons.add), label: const Text('Ajouter')),
      body: loading ? const Center(child: CircularProgressIndicator()) : error != null ? Center(child: Text(error!)) : Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
          child: TextField(
            onChanged: (value) => setState(() => query = value),
            decoration: InputDecoration(
              hintText: '⌕ Rechercher un produit...',
              filled: true,
              fillColor: Colors.white,
              contentPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(28),
                borderSide: const BorderSide(color: Color(0xFFE2D9C9)),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(28),
                borderSide: const BorderSide(color: Color(0xFFE2D9C9)),
              ),
            ),
          ),
        ),
        Padding(padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 2), child: Row(children: [Expanded(child: Text('${shown.length} produits · ${selected.length} sélectionné(s)', style: const TextStyle(fontSize: 13, color: Color(0xFF59647C)))), TextButton(onPressed: () => setState(() { if (selected.length == shown.length) { selected.clear(); } else { selected.addAll(shown.map((p) => p['id'] as int)); } }), child: Text(selected.length == shown.length && shown.isNotEmpty ? 'Tout désélectionner' : 'Tout sélectionner', style: const TextStyle(color: Color(0xFF9A6B08), fontWeight: FontWeight.w700)))])),
        if (selected.isNotEmpty) Padding(padding: const EdgeInsets.fromLTRB(18, 0, 18, 6), child: SizedBox(width: double.infinity, child: FilledButton.tonalIcon(onPressed: deleting ? null : deleteSelected, icon: const Icon(Icons.delete_outline), label: Text('Supprimer ${selected.length} sélectionné(s)')))),
        Expanded(child: shown.isEmpty ? const Center(child: Text('Aucun produit.')) : ListView.builder(padding: const EdgeInsets.fromLTRB(20, 4, 20, 90), itemCount: shown.length, itemBuilder: (c, i) {
          final p = shown[i] as Map<String,dynamic>; final id = p['id'] as int;
          return Card(margin: const EdgeInsets.only(bottom: 10), clipBehavior: Clip.antiAlias, child: Padding(padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10), child: Row(children: [SizedBox(width: 64, height: 64, child: p['image'] != null && '${p['image']}'.isNotEmpty ? ClipRRect(borderRadius: BorderRadius.circular(14), child: Image.network('${p['image']}', fit: BoxFit.cover, errorBuilder: (_,__,___) => _photoPlaceholder())) : _photoPlaceholder()), const SizedBox(width: 12), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('${p['name'] ?? 'Produit'}', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800, color: navy, height: 1.2)), const SizedBox(height: 3), Text('${p['mat'] ?? ''}', style: const TextStyle(color: Color(0xFF946B10), fontSize: 11, fontWeight: FontWeight.w700)), Text('${p['category'] ?? ''} · ${p['price'] ?? '0'} TND · Stock ${p['stock'] ?? 0}', style: const TextStyle(color: Color(0xFF59647C), fontSize: 12))])), Checkbox(value: selected.contains(id), onChanged: (v) => setState(() => v == true ? selected.add(id) : selected.remove(id))), PopupMenuButton<String>(onSelected: (v) { if (v == 'edit') editProduct(p); if (v == 'delete') deleteOne(id); }, itemBuilder: (_) => const [PopupMenuItem(value: 'edit', child: Text('Modifier')), PopupMenuItem(value: 'delete', child: Text('Supprimer'))])])));
        })),
      ]),
    );
  }
  Widget _photoPlaceholder() => Container(color: const Color(0xFFF0EBDD), child: const Center(child: Icon(Icons.image_outlined, color: gold)));
}

class ProductEditor extends StatefulWidget { const ProductEditor({super.key, this.product}); final Map<String,dynamic>? product; @override State<ProductEditor> createState() => _ProductEditorState(); }
class _ProductEditorState extends State<ProductEditor> {
  final formKey = GlobalKey<FormState>(); final picker = ImagePicker(); late final TextEditingController name, description, price, stock; late String category; late bool available; XFile? image; bool saving = false;
  bool get editing => widget.product != null;
  @override void initState() { super.initState(); final p = widget.product ?? {}; name = TextEditingController(text: '${p['name'] ?? ''}'); description = TextEditingController(text: '${p['description'] ?? ''}'); price = TextEditingController(text: '${p['price'] ?? ''}'); stock = TextEditingController(text: '${p['stock'] ?? 0}'); category = '${p['category'] ?? 'women'}'; available = p['dispo'] as bool? ?? true; }
  @override void dispose() { name.dispose(); description.dispose(); price.dispose(); stock.dispose(); super.dispose(); }
  Future<void> pickImage() async { final x = await picker.pickImage(source: ImageSource.gallery, imageQuality: 85, maxWidth: 1600); if (x != null) setState(() => image = x); }
  Future<void> submit() async { if (!(formKey.currentState?.validate() ?? false)) return; setState(() => saving = true); try { final prefs = await SharedPreferences.getInstance(); final request = http.MultipartRequest(widget.product == null ? 'POST' : 'PATCH', Uri.parse('$apiBase/api/produits/${widget.product == null ? '' : '${widget.product!['id']}/'}')); request.headers['Authorization'] = 'Token ${prefs.getString('admin_token') ?? ''}'; request.fields.addAll({'name': name.text.trim(), 'description': description.text.trim(), 'category': category, 'price': price.text.trim(), 'stock': stock.text.trim(), 'dispo': '$available'}); if (image != null) request.files.add(http.MultipartFile.fromBytes('image', await image!.readAsBytes(), filename: image!.name)); final response = await request.send(); if (response.statusCode >= 300) throw Exception('Enregistrement impossible (${response.statusCode}).'); if (mounted) Navigator.pop(context, true); } catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', '')))); } finally { if (mounted) setState(() => saving = false); } }
  @override
  Widget build(BuildContext context) {
    final availableHeight = MediaQuery.sizeOf(context).height - MediaQuery.viewInsetsOf(context).bottom;
    return Container(
        constraints: BoxConstraints(maxHeight: availableHeight * .9),
        padding: EdgeInsets.fromLTRB(20, 10, 20, 16 + MediaQuery.viewInsetsOf(context).bottom),
        decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Container(width: 40, height: 4, decoration: BoxDecoration(color: const Color(0xFFD5CBB8), borderRadius: BorderRadius.circular(4))),
          Row(children: [Expanded(child: Text(editing ? 'Modifier le produit' : 'Ajouter un produit', style: const TextStyle(color: navy, fontWeight: FontWeight.w800, fontSize: 22))), IconButton(onPressed: () => Navigator.pop(context), icon: const Icon(Icons.close, color: Color(0xFF59647C)))]),
          ConstrainedBox(constraints: BoxConstraints(maxHeight: availableHeight * .64), child: SingleChildScrollView(child: Form(key: formKey, child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Row(children: [Container(width: 76, height: 76, decoration: BoxDecoration(color: const Color(0xFFF3E7C8), borderRadius: BorderRadius.circular(16)), clipBehavior: Clip.antiAlias, child: image != null ? FutureBuilder<Uint8List>(future: image!.readAsBytes(), builder: (_, s) => s.hasData ? Image.memory(s.data!, fit: BoxFit.cover) : const Center(child: CircularProgressIndicator())) : widget.product?['image'] != null ? Image.network('${widget.product!['image']}', fit: BoxFit.cover, errorBuilder: (_,__,___) => const Icon(Icons.image_outlined, color: gold)) : const Icon(Icons.image_outlined, color: gold)), const SizedBox(width: 14), Column(crossAxisAlignment: CrossAxisAlignment.start, children: [OutlinedButton(onPressed: pickImage, style: OutlinedButton.styleFrom(foregroundColor: navy, side: const BorderSide(color: Color(0xFFD8CDBB)), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10))), child: const Text('Changer la photo')), const Text('PNG ou JPG, 5 Mo max', style: TextStyle(color: Color(0xFF59647C), fontSize: 12))])]),
            const SizedBox(height: 16), _field(name, 'Nom *', maxLines: 2, validator: (v) => v == null || v.trim().isEmpty ? 'Champ obligatoire' : null),
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(value: category, decoration: _decoration('Catégorie'), items: const [DropdownMenuItem(value: 'women', child: Text('Femmes')), DropdownMenuItem(value: 'men', child: Text('Hommes')), DropdownMenuItem(value: 'kids', child: Text('Enfants')), DropdownMenuItem(value: 'accessories', child: Text('Accessoires'))], onChanged: (v) => setState(() => category = v ?? 'women')),
            const SizedBox(height: 14),
            Row(children: [Expanded(child: _field(price, 'Prix (TND) *', numeric: true, validator: (v) => double.tryParse(v ?? '') == null ? 'Prix invalide' : null)), const SizedBox(width: 12), Expanded(child: _field(stock, 'Stock', numeric: true, validator: (v) => int.tryParse(v ?? '') == null ? 'Stock invalide' : null))]),
            const SizedBox(height: 4),
            SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Disponible', style: TextStyle(fontWeight: FontWeight.w700, color: navy)), subtitle: const Text('Visible dans la boutique'), value: available, activeTrackColor: navy, onChanged: (v) => setState(() => available = v)),
            const SizedBox(height: 10),
            TextFormField(controller: description, minLines: 3, maxLines: 4, decoration: _decoration('Description')),
          ])))),
          Row(mainAxisAlignment: MainAxisAlignment.end, children: [TextButton(onPressed: saving ? null : () => Navigator.pop(context), child: const Text('Annuler', style: TextStyle(color: navy, fontWeight: FontWeight.w700))), const SizedBox(width: 12), FilledButton(onPressed: saving ? null : submit, style: FilledButton.styleFrom(backgroundColor: navy, foregroundColor: Colors.white, padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 14)), child: Text(saving ? 'Enregistrement…' : editing ? 'Enregistrer' : 'Ajouter le produit'))]),
        ]),
      );
  }

  InputDecoration _decoration(String label) => InputDecoration(
        labelText: label,
        floatingLabelBehavior: FloatingLabelBehavior.always,
        filled: true,
        fillColor: const Color(0xFFFCFBF8),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: Color(0xFFD4C8B6))),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: Color(0xFFD4C8B6), width: 1.1)),
        focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: navy, width: 1.8)),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      );
  Widget _field(TextEditingController controller, String label, {bool numeric = false, int maxLines = 1, String? Function(String?)? validator}) => Padding(padding: const EdgeInsets.only(bottom: 12), child: TextFormField(controller: controller, maxLines: maxLines, keyboardType: numeric ? TextInputType.numberWithOptions(decimal: controller == price) : TextInputType.text, decoration: _decoration(label), validator: validator));
}

class OrdersPage extends StatefulWidget {
  const OrdersPage({super.key});
  @override
  State<OrdersPage> createState() => _OrdersPageState();
}

class _OrdersPageState extends State<OrdersPage> {
  List<dynamic> orders = [];
  bool loading = true;
  String? error;
  String filter = 'Toutes';
  final Map<String, DateTime> calls = {};
  Timer? ticker;

  @override
  void initState() {
    super.initState();
    _loadCallTimes();
    refresh();
    ticker = Timer.periodic(const Duration(seconds: 30), (_) { if (mounted) setState(() {}); });
  }

  @override
  void dispose() { ticker?.cancel(); super.dispose(); }

  Future<void> _loadCallTimes() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString('last_calls') ?? '{}';
    final values = jsonDecode(raw) as Map<String, dynamic>;
    calls.addAll(values.map((key, value) => MapEntry(key, DateTime.tryParse(value.toString()) ?? DateTime.fromMillisecondsSinceEpoch(0))));
    if (mounted) setState(() {});
  }

  Future<void> refresh() async {
    setState(() { loading = true; error = null; });
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('admin_token') ?? '';
      final response = await http.get(Uri.parse('$apiBase/api/orders/'), headers: {'Authorization': 'Token $token'});
      if (response.statusCode == 401 || response.statusCode == 403) throw Exception('Accès refusé. Vérifiez le jeton administrateur.');
      if (response.statusCode != 200) throw Exception('Erreur serveur (${response.statusCode}).');
      final decoded = jsonDecode(response.body);
      orders = decoded is List ? decoded : (decoded['results'] as List? ?? []);
    } catch (e) { error = e.toString().replaceFirst('Exception: ', ''); }
    if (mounted) setState(() => loading = false);
  }

  Future<void> updateStatus(Map<String, dynamic> order, String status) async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('admin_token') ?? '';
    final response = await http.patch(Uri.parse('$apiBase/api/orders/${order['id']}/'), headers: {'Authorization': 'Token $token', 'Content-Type': 'application/json'}, body: jsonEncode({'status': status}));
    if (response.statusCode >= 300) { _snack('Impossible de mettre à jour le statut.'); return; }
    await refresh();
  }

  Future<void> trashOrder(Map<String,dynamic> order) async {
    final yes = await showDialog<bool>(context: context, builder: (c) => AlertDialog(title: const Text('Supprimer la commande ?'), content: const Text('Elle sera déplacée dans la corbeille.'), actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Annuler')), FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('Supprimer'))]));
    if (yes == true) await updateStatus(order, 'D');
  }

  Future<void> callCustomer(Map<String, dynamic> order) async {
    final key = '${order['id'] ?? order['ticket_number']}';
    final last = calls[key];
    if (last != null && DateTime.now().difference(last) < callCooldown) return;
    final phone = (order['phone'] ?? '').toString().replaceAll(RegExp(r'[^+0-9]'), '');
    final uri = Uri(scheme: 'tel', path: phone);
    if (phone.isEmpty || !await canLaunchUrl(uri)) { _snack('Impossible d’ouvrir l’application Téléphone.'); return; }
    final now = DateTime.now();
    calls[key] = now;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('last_calls', jsonEncode(calls.map((k, v) => MapEntry(k, v.toIso8601String()))));
    setState(() {});
    await launchUrl(uri);
  }

  void _snack(String message) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));

  @override
  Widget build(BuildContext context) {
    final activeOrders = orders.where((o) => o['status'] != 'D').toList();
    final filtered = activeOrders.where((o) => filter == 'Toutes' || o['status'] == _statusFor(filter)).toList();
    return Scaffold(
      appBar: AppBar(toolbarHeight: 82, title: const Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [Text('ESPACE ADMINISTRATION', style: TextStyle(color: Color(0xFF9A6B08), fontSize: 11, letterSpacing: 1.1, fontWeight: FontWeight.w700)), Text('Commandes', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 26, color: navy))]), actions: [Padding(padding: const EdgeInsets.only(right: 14), child: CircleAvatar(backgroundColor: const Color(0xFFF0E8D4), child: IconButton(tooltip: 'Actualiser', onPressed: refresh, icon: const Icon(Icons.refresh, color: navy))))]),
      body: RefreshIndicator(onRefresh: refresh, child: CustomScrollView(slivers: [
        SliverToBoxAdapter(child: Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 12), child: Wrap(spacing: 8, children: [
          _filterChip('Toutes', activeOrders.length),
          _filterChip('En cours', activeOrders.where((o) => o['status'] == 'in_progress' || o['status'] == 'taken_by_delivery').length),
          _filterChip('Livrées', activeOrders.where((o) => o['status'] == 'delivered').length),
        ]))),
        if (loading) const SliverFillRemaining(child: Center(child: CircularProgressIndicator()))
        else if (error != null) SliverFillRemaining(child: Center(child: Padding(padding: const EdgeInsets.all(24), child: Column(mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.cloud_off, size: 44, color: navy), const SizedBox(height: 12), Text(error!, textAlign: TextAlign.center), const SizedBox(height: 12), FilledButton(onPressed: refresh, child: const Text('Réessayer'))]))))
        else if (filtered.isEmpty) const SliverFillRemaining(child: Center(child: Text('Aucune commande pour ce filtre.')))
        else SliverPadding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 24), sliver: SliverList.builder(itemCount: filtered.length, itemBuilder: (context, index) => _orderCard(filtered[index] as Map<String, dynamic>, initiallyExpanded: index == 0))),
      ])),
    );
  }

  Widget _filterChip(String label, int count) => ChoiceChip(label: Text('$label $count'), selected: filter == label, selectedColor: navy, labelStyle: TextStyle(color: filter == label ? Colors.white : navy, fontWeight: FontWeight.w600), side: BorderSide(color: filter == label ? navy : const Color(0xFFD8CDBB)), backgroundColor: Colors.white, onSelected: (_) => setState(() => filter = label));

  Widget _tokenField(BuildContext context) => FutureBuilder<SharedPreferences>(future: SharedPreferences.getInstance(), builder: (context, snapshot) => InkWell(onTap: () async {
    final prefs = await SharedPreferences.getInstance();
    final controller = TextEditingController(text: prefs.getString('admin_token') ?? '');
    if (!context.mounted) return;
    await showDialog<void>(context: context, builder: (ctx) => AlertDialog(title: const Text('Jeton administrateur'), content: TextField(controller: controller, obscureText: true, decoration: const InputDecoration(hintText: 'Token API')), actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Annuler')), FilledButton(onPressed: () async { await prefs.setString('admin_token', controller.text.trim()); if (ctx.mounted) Navigator.pop(ctx); refresh(); }, child: const Text('Enregistrer'))]));
  }, child: Container(padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10), decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12), border: Border.all(color: const Color(0xFFE9E2D4))), child: const Row(children: [Icon(Icons.lock_outline, size: 17, color: navy), SizedBox(width: 8), Expanded(child: Text('Configurer le jeton administrateur', style: TextStyle(color: navy))), Icon(Icons.chevron_right, color: navy)]))));

  Widget _orderCard(Map<String, dynamic> order, {bool initiallyExpanded = false}) {
    final key = '${order['id'] ?? order['ticket_number']}';
    final lastCall = calls[key];
    final remaining = lastCall == null ? Duration.zero : callCooldown - DateTime.now().difference(lastCall);
    final canCall = remaining <= Duration.zero;
    final status = order['status']?.toString() ?? 'in_progress';
    final items = (order['items'] as List? ?? []);
    return Card(margin: const EdgeInsets.only(bottom: 10), clipBehavior: Clip.antiAlias, child: ExpansionTile(initiallyExpanded: initiallyExpanded, tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4), childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 14), trailing: _statusBadge(status), title: Text('Ticket ${order['ticket_number'] ?? '—'}', style: const TextStyle(fontSize: 16, color: navy, fontWeight: FontWeight.w800)), subtitle: Text('${order['full_name'] ?? ''} · ${items.length} article(s)\n${_date(order['created_at'])}', style: const TextStyle(color: Color(0xFF59647C), height: 1.4)), children: [
      _info(Icons.person_outline, (order['full_name'] ?? 'Client').toString()),
      _info(Icons.phone_outlined, (order['phone'] ?? '').toString()),
      _info(Icons.location_on_outlined, '${order['address'] ?? ''}, ${order['city'] ?? ''} ${order['postal_code'] ?? ''}'),
      if (items.isNotEmpty) Container(margin: const EdgeInsets.symmetric(vertical: 8), padding: const EdgeInsets.all(12), decoration: BoxDecoration(color: const Color(0xFFFAF6EE), borderRadius: BorderRadius.circular(14)), child: Column(children: items.map<Widget>((item) => Padding(padding: const EdgeInsets.symmetric(vertical: 4), child: Row(children: [Expanded(child: Text('${item['product_name'] ?? 'Article'} × ${item['quantity'] ?? 1}', style: const TextStyle(fontSize: 13))), Text('${item['line_total'] ?? item['unit_price'] ?? ''} TND', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13))]))).toList())),
      Row(children: [const Expanded(child: Text('Total avec livraison', style: TextStyle(color: Color(0xFF59647C)))), Text('${order['total'] ?? ''} ', style: const TextStyle(color: navy, fontSize: 21, fontWeight: FontWeight.w800)), const Text('TND', style: TextStyle(color: navy, fontSize: 12, fontWeight: FontWeight.w700))]),
      const SizedBox(height: 10), Row(children: [Expanded(child: FilledButton(onPressed: canCall ? () => callCustomer(order) : null, style: FilledButton.styleFrom(backgroundColor: const Color(0xFFF0E8D4), foregroundColor: Colors.black87, disabledBackgroundColor: const Color(0xFFF0E8D4), disabledForegroundColor: Colors.black45), child: Text(canCall ? 'Appeler' : _duration(remaining)))), const SizedBox(width: 8), Expanded(child: DropdownButtonFormField<String>(value: status, isExpanded: true, decoration: InputDecoration(contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8), border: OutlineInputBorder(borderRadius: BorderRadius.circular(12))), items: const [DropdownMenuItem(value: 'in_progress', child: Text('En cours')), DropdownMenuItem(value: 'taken_by_delivery', child: Text('Prise en charge')), DropdownMenuItem(value: 'delivered', child: Text('Livrée'))], onChanged: (value) { if (value != null && value != status) updateStatus(order, value); })), IconButton.filled(tooltip: 'Déplacer dans la corbeille', onPressed: () => trashOrder(order), style: IconButton.styleFrom(backgroundColor: const Color(0xFFFCE8E6), foregroundColor: Colors.redAccent), icon: const Icon(Icons.delete_outline))]),
    ]));
  }

  Widget _info(IconData icon, String value) => Padding(padding: const EdgeInsets.only(bottom: 7), child: Row(children: [Icon(icon, size: 17, color: navy), const SizedBox(width: 8), Expanded(child: Text(value.isEmpty ? '—' : value))]));
  Widget _statusBadge(String status) { final label = switch (status) {'taken_by_delivery' => 'Livreur', 'delivered' => 'Livrée', _ => 'En cours'}; return Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6), decoration: BoxDecoration(color: const Color(0xFFF4EFDF), borderRadius: BorderRadius.circular(20)), child: Text(label, style: const TextStyle(color: navy, fontSize: 12, fontWeight: FontWeight.w700))); }
  String _statusFor(String label) => switch (label) {'En cours' => 'in_progress', 'Livreur' => 'taken_by_delivery', _ => 'delivered'};
  String _date(dynamic value) { final date = DateTime.tryParse('$value')?.toLocal(); return date == null ? '' : '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year} · ${date.hour.toString().padLeft(2, '0')}:${date.minute.toString().padLeft(2, '0')}'; }
  String _duration(Duration value) { final mins = value.inMinutes < 0 ? 0 : value.inMinutes; return '${(mins ~/ 60).toString().padLeft(2, '0')}h ${(mins % 60).toString().padLeft(2, '0')}'; }
}

class TrashPage extends StatefulWidget { const TrashPage({super.key}); @override State<TrashPage> createState() => _TrashPageState(); }
class _TrashPageState extends State<TrashPage> {
  List<dynamic> trashed = []; bool loading = true; String? error;
  @override void initState() { super.initState(); load(); }
  Future<void> load() async { setState(() { loading = true; error = null; }); try { final prefs = await SharedPreferences.getInstance(); final r = await http.get(Uri.parse('$apiBase/api/orders/'), headers: {'Authorization': 'Token ${prefs.getString('admin_token') ?? ''}'}); if (r.statusCode != 200) throw Exception('Erreur serveur (${r.statusCode})'); final d = jsonDecode(r.body); final all = d is List ? d : (d['results'] as List? ?? []); trashed = all.where((o) => o['status'] == 'D').toList(); } catch (e) { error = e.toString().replaceFirst('Exception: ', ''); } if (mounted) setState(() => loading = false); }
  Future<void> _patch(Map<String,dynamic> order, String status) async { final prefs = await SharedPreferences.getInstance(); final r = await http.patch(Uri.parse('$apiBase/api/orders/${order['id']}/'), headers: {'Authorization': 'Token ${prefs.getString('admin_token') ?? ''}', 'Content-Type': 'application/json'}, body: jsonEncode({'status': status})); if (r.statusCode >= 300) { _message('Modification impossible.'); return; } await load(); }
  Future<void> _hardDelete(Map<String,dynamic> order) async { final yes = await showDialog<bool>(context: context, builder: (c) => AlertDialog(title: const Text('Suppression définitive'), content: const Text('Cette commande et son historique seront supprimés sans possibilité de restauration.'), actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Annuler')), FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('Supprimer définitivement'))])); if (yes != true) return; final prefs = await SharedPreferences.getInstance(); final r = await http.delete(Uri.parse('$apiBase/api/orders/${order['id']}/'), headers: {'Authorization': 'Token ${prefs.getString('admin_token') ?? ''}'}); if (r.statusCode >= 300) { _message('Suppression impossible.'); return; } await load(); }
  void _message(String s) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(s)));
  @override Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('Corbeille'), actions: [IconButton(onPressed: load, icon: const Icon(Icons.refresh))]), body: loading ? const Center(child: CircularProgressIndicator()) : error != null ? Center(child: Text(error!)) : trashed.isEmpty ? const Center(child: Text('La corbeille est vide.')) : ListView.builder(padding: const EdgeInsets.all(14), itemCount: trashed.length, itemBuilder: (_, i) { final o = trashed[i] as Map<String,dynamic>; return Card(margin: const EdgeInsets.only(bottom: 10), child: Padding(padding: const EdgeInsets.all(14), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('${o['ticket_number'] ?? 'Commande'} · ${o['full_name'] ?? ''}', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: navy)), const SizedBox(height: 5), Text('${o['phone'] ?? ''} · ${o['city'] ?? ''}'), Text('${o['total'] ?? ''} TND'), const SizedBox(height: 10), Wrap(spacing: 8, children: [OutlinedButton.icon(onPressed: () => _patch(o, 'in_progress'), icon: const Icon(Icons.restore), label: const Text('Restaurer')), FilledButton.tonalIcon(onPressed: () => _hardDelete(o), icon: const Icon(Icons.delete_forever), label: const Text('Supprimer définitivement'))])]))); }));
}
