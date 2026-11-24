import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import 'firebase_options.dart';

const navy = Color(0xFF1B2A4B);
const gold = Color(0xFFC9A227);
const apiBaseOverride = String.fromEnvironment('API_BASE');
String get apiBase {
  if (apiBaseOverride.isNotEmpty) return apiBaseOverride;
  return kIsWeb ? 'http://127.0.0.1:8000' : 'http://10.0.2.2:8000';
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    await Firebase.initializeApp(
      options: DefaultFirebaseOptions.currentPlatform,
    );
  } catch (_) {
    // Keep the app usable when Firebase is unavailable on a target platform.
  }
  runApp(const LivraisonApp());
}

class LivraisonApp extends StatelessWidget {
  const LivraisonApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'IbaChic Livraison',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: const Color(0xFFF7F4EE),
      colorScheme: ColorScheme.fromSeed(
        seedColor: navy,
        primary: navy,
        secondary: gold,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: Color(0xFFF7F4EE),
        foregroundColor: navy,
        elevation: 0,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: Color(0xFFE2D9C9)),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: Color(0xFFE2D9C9)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: navy, width: 1.5),
        ),
      ),
    ),
    home: const SessionGate(),
  );
}

enum AppLanguage { french, tunisian }

class Copy {
  Copy(this.language);
  final AppLanguage language;
  bool get isTunisian => language == AppLanguage.tunisian;
  String get appTitle => isTunisian ? 'توصيل IbaChic' : 'Livraisons';
  String get eyebrow => isTunisian ? 'فضاء التوصيل' : 'ESPACE LIVRAISON';
  String get signIn => isTunisian ? 'دخول' : 'Connexion';
  String get phone => isTunisian ? 'رقم الهاتف' : 'Numéro de téléphone';
  String get password => isTunisian ? 'كلمة السر' : 'Mot de passe';
  String get login => isTunisian ? 'ادخل لحسابك' : 'Se connecter';
  String get invalidCredentials => isTunisian
      ? 'المعطيات غالطة. ثبت رقم الهاتف وكلمة السر.'
      : 'Identifiants incorrects. Vérifiez le téléphone et le mot de passe.';
  String get connectionError => isTunisian
      ? 'ما نجّمش نوصلو للسيرفر. عاود حاول.'
      : 'Connexion au serveur impossible. Réessayez.';
  String get orders => isTunisian ? 'التوصيلات' : 'Mes livraisons';
  String get assigned => isTunisian ? 'طلبات باش توصلهم' : 'Commandes à livrer';
  String get noOrders => isTunisian
      ? 'ما فما حتى طلبية للتوصيل توّة.'
      : 'Aucune commande à livrer pour le moment.';
  String get customer => isTunisian ? 'الحريف' : 'Client';
  String get address => isTunisian ? 'العنوان' : 'Adresse';
  String get total =>
      isTunisian ? 'المجموع مع التوصيل' : 'Total avec livraison';
  String get call => isTunisian ? 'عيّط للحريف' : 'Appeler le client';
  String get markDelivered => isTunisian ? 'تسلّمت' : 'Marquer livrée';
  String get delivered => isTunisian ? 'التوصيل تمّ' : 'Commande livrée';
  String get deliveryError => isTunisian
      ? 'ما نجّمش نحدّثو الطلبية.'
      : 'Impossible de mettre à jour la commande.';
  String get refresh => isTunisian ? 'تحديث' : 'Actualiser';
  String get logout => isTunisian ? 'خروج' : 'Déconnexion';
  String get languageLabel => isTunisian ? 'تونسي' : 'Français';
  String get hintPhone => isTunisian ? '20 000 000' : '20 000 000';
  String get retry => isTunisian ? 'عاود حاول' : 'Réessayer';
  String get callError => isTunisian
      ? 'ما نجّمش نحلّ التليفون.'
      : 'Impossible d’ouvrir l’application téléphone.';
  String get securityNote => isTunisian
      ? 'الدخول مخصّص لفريق التوصيل.'
      : 'Accès réservé à l’équipe de livraison.';
  String get greeting => isTunisian ? 'عسلامة' : 'Bonjour';
  String get newDelivery => isTunisian ? 'توصيلة جديدة' : 'Nouvelle livraison';
  String get newDeliveryBody => isTunisian
      ? 'تعيّنتلك توصيلية جديدة. حلّ التطبيق باش تشوف التفاصيل.'
      : 'Une nouvelle livraison vous a été attribuée. Ouvrez l’application pour voir les informations.';
}

class DeliverySession {
  const DeliverySession({required this.token, required this.name, required this.phone});
  final String token;
  final String name;
  final String phone;
}

class SessionGate extends StatefulWidget {
  const SessionGate({super.key});

  @override
  State<SessionGate> createState() => _SessionGateState();
}

class _SessionGateState extends State<SessionGate> {
  DeliverySession? session;
  bool loading = true;
  AppLanguage language = AppLanguage.french;

  @override
  void initState() {
    super.initState();
    _restore();
  }

  Future<void> _restore() async {
    final prefs = await SharedPreferences.getInstance();
    if (!mounted) return;
    setState(() {
      final savedToken = prefs.getString('delivery_token');
      session = savedToken == null
          ? null
          : DeliverySession(
              token: savedToken,
              name: prefs.getString('delivery_name') ?? '',
              phone: prefs.getString('delivery_phone') ?? '',
            );
      language = prefs.getString('delivery_language') == 'tn'
          ? AppLanguage.tunisian
          : AppLanguage.french;
      loading = false;
    });
  }

  Future<void> _setLanguage(AppLanguage value) async {
    setState(() => language = value);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      'delivery_language',
      value == AppLanguage.tunisian ? 'tn' : 'fr',
    );
  }

  Future<void> _signedIn(String token, String name, String phone) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('delivery_token', token);
    await prefs.setString('delivery_name', name);
    await prefs.setString('delivery_phone', phone);
    if (mounted) setState(() => session = DeliverySession(token: token, name: name, phone: phone));
  }

  Future<void> _signOut() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('delivery_token');
    await prefs.remove('delivery_name');
    await prefs.remove('delivery_phone');
    if (mounted) setState(() => session = null);
  }

  @override
  Widget build(BuildContext context) {
    final copy = Copy(language);
    if (loading)
      return const Scaffold(
        body: Center(child: CircularProgressIndicator(color: navy)),
      );
    if (session == null || session!.token.isEmpty) {
      return Directionality(
        textDirection: copy.isTunisian ? TextDirection.rtl : TextDirection.ltr,
        child: LoginScreen(
          copy: copy,
          onLanguageChanged: _setLanguage,
          onSignedIn: _signedIn,
        ),
      );
    }
    return Directionality(
      textDirection: copy.isTunisian ? TextDirection.rtl : TextDirection.ltr,
      child: DeliveryHome(
        session: session!,
        copy: copy,
        language: language,
        onLanguageChanged: _setLanguage,
        onLogout: _signOut,
      ),
    );
  }
}

class LoginScreen extends StatefulWidget {
  const LoginScreen({
    super.key,
    required this.copy,
    required this.onLanguageChanged,
    required this.onSignedIn,
  });
  final Copy copy;
  final ValueChanged<AppLanguage> onLanguageChanged;
  final void Function(String token, String name, String phone) onSignedIn;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final formKey = GlobalKey<FormState>();
  final phoneController = TextEditingController();
  final passwordController = TextEditingController();
  bool busy = false;
  bool obscurePassword = true;
  String? error;

  @override
  void dispose() {
    phoneController.dispose();
    passwordController.dispose();
    super.dispose();
  }

  Future<void> _login() async {
    if (!(formKey.currentState?.validate() ?? false)) return;
    FocusScope.of(context).unfocus();
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final response = await http.post(
        Uri.parse('$apiBase/api/delivery/auth/login/'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'phone': phoneController.text.replaceAll(RegExp(r'\D'), ''),
          'password': passwordController.text,
        }),
      );
      if (response.statusCode != 200) {
        setState(() => error = widget.copy.invalidCredentials);
        return;
      }
      final data = jsonDecode(response.body) as Map<String, dynamic>;
      widget.onSignedIn(
        '${data['token']}',
        '${data['name'] ?? ''}',
        phoneController.text.replaceAll(RegExp(r'\D'), ''),
      );
    } catch (_) {
      setState(() => error = widget.copy.connectionError);
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(22),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 430),
            child: Card(
              color: Colors.white,
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(24),
                side: const BorderSide(color: Color(0xFFE9E2D4)),
              ),
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Form(
                  key: formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Align(
                        alignment: Alignment.centerRight,
                        child: _LanguageToggle(
                          language: widget.copy.language,
                          onChanged: widget.onLanguageChanged,
                        ),
                      ),
                      const SizedBox(height: 8),
                      const _BrandMark(),
                      const SizedBox(height: 26),
                      Text(
                        widget.copy.eyebrow,
                        style: const TextStyle(
                          color: Color(0xFF9A6B08),
                          fontSize: 11,
                          letterSpacing: 1.2,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        widget.copy.signIn,
                        style: const TextStyle(
                          color: navy,
                          fontSize: 29,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        widget.copy.securityNote,
                        style: const TextStyle(color: Color(0xFF69738A)),
                      ),
                      const SizedBox(height: 24),
                      TextFormField(
                        controller: phoneController,
                        keyboardType: TextInputType.phone,
                        decoration: InputDecoration(
                          labelText: widget.copy.phone,
                          hintText: widget.copy.hintPhone,
                          prefixText: '+216  ',
                        ),
                        validator: (value) =>
                            value == null ||
                                value.replaceAll(RegExp(r'\D'), '').length != 8
                            ? 'Saisissez les 8 chiffres.'
                            : null,
                        onFieldSubmitted: (_) => _login(),
                      ),
                      const SizedBox(height: 16),
                      TextFormField(
                        controller: passwordController,
                        obscureText: obscurePassword,
                        decoration: InputDecoration(
                          labelText: widget.copy.password,
                          suffixIcon: IconButton(
                            onPressed: () => setState(
                              () => obscurePassword = !obscurePassword,
                            ),
                            icon: Icon(
                              obscurePassword
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined,
                            ),
                          ),
                        ),
                        validator: (value) => value == null || value.isEmpty
                            ? widget.copy.password
                            : null,
                        onFieldSubmitted: (_) => _login(),
                      ),
                      if (error != null) ...[
                        const SizedBox(height: 14),
                        Text(
                          error!,
                          style: const TextStyle(color: Color(0xFFB3261E)),
                        ),
                      ],
                      const SizedBox(height: 22),
                      FilledButton(
                        onPressed: busy ? null : _login,
                        style: FilledButton.styleFrom(
                          backgroundColor: navy,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                        ),
                        child: busy
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : Text(
                                widget.copy.login,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

class DeliveryHome extends StatefulWidget {
  const DeliveryHome({
    super.key,
    required this.session,
    required this.copy,
    required this.language,
    required this.onLanguageChanged,
    required this.onLogout,
  });
  final DeliverySession session;
  final Copy copy;
  final AppLanguage language;
  final ValueChanged<AppLanguage> onLanguageChanged;
  final VoidCallback onLogout;

  @override
  State<DeliveryHome> createState() => _DeliveryHomeState();
}

class _DeliveryHomeState extends State<DeliveryHome> with WidgetsBindingObserver {
  final FlutterLocalNotificationsPlugin notifications =
      FlutterLocalNotificationsPlugin();
  List<Map<String, dynamic>> orders = [];
  bool loading = true;
  String? error;
  bool refreshing = false;
  bool notificationsReady = false;
  Timer? refreshTimer;
  StreamSubscription<RemoteMessage>? foregroundMessages;
  StreamSubscription<String>? tokenChanges;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _initializePush();
    refreshTimer = Timer.periodic(
      const Duration(seconds: 45),
      (_) => refresh(showLoader: false),
    );
  }

  @override
  void dispose() {
    refreshTimer?.cancel();
    foregroundMessages?.cancel();
    tokenChanges?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) refresh(showLoader: false);
  }

  Future<void> _initializePush() async {
    try {
      if (!kIsWeb) {
        await notifications.initialize(
          const InitializationSettings(
            android: AndroidInitializationSettings('@mipmap/ic_launcher'),
            iOS: DarwinInitializationSettings(),
          ),
        );
        await notifications
            .resolvePlatformSpecificImplementation<
              AndroidFlutterLocalNotificationsPlugin
            >()
            ?.requestNotificationsPermission();
      }
      if (mounted) setState(() => notificationsReady = true);
      final messaging = FirebaseMessaging.instance;
      await messaging.requestPermission(alert: true, badge: true, sound: true);
      const vapidKey = String.fromEnvironment('FCM_VAPID_KEY');
      if (!kIsWeb || vapidKey.isNotEmpty) {
        final pushToken = await messaging.getToken(
          vapidKey: kIsWeb ? vapidKey : null,
        );
        if (pushToken != null) await _registerPushToken(pushToken);
      }
      tokenChanges = messaging.onTokenRefresh.listen(_registerPushToken);
      foregroundMessages = FirebaseMessaging.onMessage.listen((_) {
        _showPushNotification();
      });
      FirebaseMessaging.onMessageOpenedApp.listen((_) {
        refresh(showLoader: false);
      });
      await refresh();
    } catch (_) {
      // Keep delivery refresh available if the platform notification API is unavailable.
      await refresh();
    }
  }

  Future<void> _registerPushToken(String pushToken) async {
    final response = await http.post(
      Uri.parse('$apiBase/api/delivery/device-token/'),
      headers: {
        'Authorization': 'Token ${widget.session.token}',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'token': pushToken,
        'platform': kIsWeb ? 'web' : defaultTargetPlatform.name.toLowerCase(),
        'language': widget.language == AppLanguage.tunisian ? 'tn' : 'fr',
      }),
    );
    if (response.statusCode >= 300) {
      throw Exception('Could not register notification device');
    }
  }

  Future<void> _showPushNotification() async {
    if (kIsWeb) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(widget.copy.newDelivery)),
        );
      }
      return;
    }
    await _showLocalNotification(
      DateTime.now().millisecondsSinceEpoch ~/ 1000,
      widget.copy.newDelivery,
      widget.copy.newDeliveryBody,
      null,
    );
  }

  Future<void> _showLocalNotification(
    int id,
    String title,
    String body,
    String? payload,
  ) async {
    await notifications.show(
      id,
      title,
      body,
      const NotificationDetails(
        android: AndroidNotificationDetails(
          'assigned_deliveries',
          'Nouvelles livraisons',
          channelDescription: 'Alertes lorsqu’une livraison vous est attribuée.',
          importance: Importance.high,
          priority: Priority.high,
          icon: '@mipmap/ic_launcher',
        ),
        iOS: DarwinNotificationDetails(),
      ),
      payload: payload,
    );
  }

  Future<void> _rememberNotifiedOrder(String id) async {
    final prefs = await SharedPreferences.getInstance();
    final key = 'delivery_notified_${widget.session.phone}';
    final ids = prefs.getStringList(key) ?? <String>[];
    if (!ids.contains(id)) {
      ids.add(id);
      await prefs.setStringList(key, ids.take(500).toList());
    }
  }

  Future<void> refresh({bool showLoader = true}) async {
    if (refreshing) return;
    refreshing = true;
    if (showLoader && mounted)
      setState(() {
        loading = true;
        error = null;
      });
    try {
      final response = await http.get(
        Uri.parse('$apiBase/api/delivery/orders/'),
        headers: {'Authorization': 'Token ${widget.session.token}'},
      );
      if (response.statusCode == 401 || response.statusCode == 403) {
        widget.onLogout();
        return;
      }
      if (response.statusCode != 200)
        throw Exception('HTTP ${response.statusCode}');
      final data = jsonDecode(response.body);
      final list = data is List ? data : (data['results'] as List? ?? []);
      final fetchedOrders = list
          .whereType<Map>()
          .map((item) => Map<String, dynamic>.from(item))
          .toList();
      if (notificationsReady) await _notifyPolledDeliveries(fetchedOrders);
      if (!mounted) return;
      setState(() {
        orders = fetchedOrders;
        error = null;
      });
    } catch (_) {
      if (mounted) setState(() => error = widget.copy.connectionError);
    } finally {
      refreshing = false;
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _notifyPolledDeliveries(
    List<Map<String, dynamic>> fetchedOrders,
  ) async {
    final prefs = await SharedPreferences.getInstance();
    final key = 'delivery_notified_${widget.session.phone}';
    final seededKey = '${key}_seeded';
    final notified = (prefs.getStringList(key) ?? <String>[]).toSet();
    if (prefs.getBool(seededKey) != true) {
      notified.addAll(fetchedOrders.map((order) => '${order['id']}'));
      await prefs.setStringList(key, notified.toList().take(500).toList());
      await prefs.setBool(seededKey, true);
      return;
    }
    for (final order in fetchedOrders) {
      final id = '${order['id']}';
      if (id == 'null' || !notified.add(id)) continue;
      if (!kIsWeb) {
        await _showLocalNotification(
          int.tryParse(id) ?? DateTime.now().millisecondsSinceEpoch ~/ 1000,
          widget.copy.newDelivery,
          widget.copy.newDeliveryBody,
          id,
        );
      }
    }
    await prefs.setStringList(key, notified.toList().take(500).toList());
  }

  Future<void> markDelivered(Map<String, dynamic> order) async {
    try {
      final response = await http.patch(
        Uri.parse('$apiBase/api/delivery/orders/${order['id']}/'),
        headers: {
          'Authorization': 'Token ${widget.session.token}',
          'Content-Type': 'application/json',
        },
        body: jsonEncode({'status': 'delivered'}),
      );
      if (response.statusCode >= 300) throw Exception('update failed');
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(widget.copy.delivered)));
        await refresh(showLoader: false);
      }
    } catch (_) {
      if (mounted)
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(widget.copy.deliveryError)));
    }
  }

  Future<void> callCustomer(String phone) async {
    final normalized = phone.replaceAll(RegExp(r'[^+0-9]'), '');
    final uri = Uri(scheme: 'tel', path: normalized);
    if (!await canLaunchUrl(uri) || !await launchUrl(uri)) {
      if (mounted)
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(widget.copy.callError)));
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      toolbarHeight: 76,
      title: const _BrandMark(compact: true),
      actions: [
        _LanguageToggle(
          language: widget.language,
          onChanged: widget.onLanguageChanged,
        ),
        IconButton(
          tooltip: widget.copy.refresh,
          onPressed: refresh,
          icon: const Icon(Icons.refresh),
        ),
        IconButton(
          tooltip: widget.copy.logout,
          onPressed: () async {
            try {
              await http.delete(
                Uri.parse('$apiBase/api/delivery/device-token/'),
                headers: {
                  'Authorization': 'Token ${widget.session.token}',
                  'Content-Type': 'application/json',
                },
              );
            } catch (_) {
              // A stale device token can be cleaned up the next time it is used.
            }
            widget.onLogout();
          },
          icon: const Icon(Icons.logout_outlined),
        ),
        const SizedBox(width: 8),
      ],
    ),
    body: RefreshIndicator(
      onRefresh: refresh,
      child: CustomScrollView(
        slivers: [
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 10, 20, 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    widget.copy.eyebrow,
                    style: const TextStyle(
                      color: Color(0xFF9A6B08),
                      fontSize: 11,
                      letterSpacing: 1.2,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 5),
                  Text(
                    widget.copy.orders,
                    style: const TextStyle(
                      fontSize: 28,
                      fontWeight: FontWeight.w800,
                      color: navy,
                    ),
                  ),
                  const SizedBox(height: 5),
                  Text(
                    '${orders.length} ${widget.copy.assigned.toLowerCase()}',
                    style: const TextStyle(color: Color(0xFF626C81)),
                  ),
                ],
              ),
            ),
          ),
          if (loading)
            const SliverFillRemaining(
              child: Center(child: CircularProgressIndicator(color: navy)),
            )
          else if (error != null)
            SliverFillRemaining(
              hasScrollBody: false,
              child: _EmptyState(
                icon: Icons.cloud_off_outlined,
                message: error!,
                actionLabel: widget.copy.retry,
                onAction: refresh,
              ),
            )
          else if (orders.isEmpty)
            SliverFillRemaining(
              hasScrollBody: false,
              child: _EmptyState(
                icon: Icons.local_shipping_outlined,
                message: widget.copy.noOrders,
                actionLabel: widget.copy.refresh,
                onAction: refresh,
              ),
            )
          else
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(18, 0, 18, 28),
              sliver: SliverList.builder(
                itemCount: orders.length,
                itemBuilder: (context, index) => _OrderCard(
                  order: orders[index],
                  copy: widget.copy,
                  onCall: callCustomer,
                  onDelivered: markDelivered,
                ),
              ),
            ),
        ],
      ),
    ),
  );
}

class _OrderCard extends StatelessWidget {
  const _OrderCard({
    required this.order,
    required this.copy,
    required this.onCall,
    required this.onDelivered,
  });
  final Map<String, dynamic> order;
  final Copy copy;
  final ValueChanged<String> onCall;
  final ValueChanged<Map<String, dynamic>> onDelivered;

  @override
  Widget build(BuildContext context) {
    final customer = '${order['full_name'] ?? ''}'.trim();
    final phone = '${order['phone'] ?? ''}';
    final address = [
      order['address'],
      order['city'],
      order['postal_code'],
    ].where((part) => part != null && '$part'.trim().isNotEmpty).join(', ');
    final total = double.tryParse('${order['total'] ?? 0}') ?? 0;
    return Card(
      margin: const EdgeInsets.only(bottom: 14),
      color: Colors.white,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: const BorderSide(color: Color(0xFFE9E2D4)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                CircleAvatar(
                  backgroundColor: const Color(0xFFF1E8D4),
                  foregroundColor: navy,
                  child: const Icon(Icons.person_outline),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    customer,
                    style: const TextStyle(
                      color: navy,
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 18),
            _InfoLine(
              icon: Icons.phone_outlined,
              label: copy.phone,
              value: phone,
              onTap: () => onCall(phone),
            ),
            const SizedBox(height: 14),
            _InfoLine(
              icon: Icons.location_on_outlined,
              label: copy.address,
              value: address,
            ),
            const SizedBox(height: 16),
            Container(height: 1, color: const Color(0xFFEDE6DA)),
            const SizedBox(height: 15),
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: Text(
                    copy.total,
                    style: const TextStyle(
                      color: Color(0xFF626C81),
                      fontSize: 13,
                    ),
                  ),
                ),
                Text(
                  '${total.toStringAsFixed(2)} ',
                  style: const TextStyle(
                    color: navy,
                    fontSize: 23,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const Padding(
                  padding: EdgeInsets.only(bottom: 4),
                  child: Text(
                    'TND',
                    style: TextStyle(
                      color: navy,
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: () => onDelivered(order),
                icon: const Icon(Icons.check_circle_outline),
                label: Text(copy.markDelivered),
                style: FilledButton.styleFrom(
                  backgroundColor: navy,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(13),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _InfoLine extends StatelessWidget {
  const _InfoLine({
    required this.icon,
    required this.label,
    required this.value,
    this.onTap,
  });
  final IconData icon;
  final String label;
  final String value;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(12),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, color: gold, size: 20),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: const TextStyle(color: Color(0xFF69738A), fontSize: 12),
              ),
              const SizedBox(height: 3),
              Text(
                value,
                style: const TextStyle(
                  color: navy,
                  fontWeight: FontWeight.w600,
                  height: 1.3,
                ),
              ),
            ],
          ),
        ),
        if (onTap != null)
          const Icon(Icons.call_outlined, color: navy, size: 19),
      ],
    ),
  );
}

class _EmptyState extends StatelessWidget {
  const _EmptyState({
    required this.icon,
    required this.message,
    required this.actionLabel,
    required this.onAction,
  });
  final IconData icon;
  final String message;
  final String actionLabel;
  final VoidCallback onAction;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 54, color: const Color(0xFF9AA2B2)),
          const SizedBox(height: 14),
          Text(
            message,
            textAlign: TextAlign.center,
            style: const TextStyle(color: Color(0xFF59647C), fontSize: 15),
          ),
          const SizedBox(height: 16),
          OutlinedButton(onPressed: onAction, child: Text(actionLabel)),
        ],
      ),
    ),
  );
}

class _LanguageToggle extends StatelessWidget {
  const _LanguageToggle({required this.language, required this.onChanged});
  final AppLanguage language;
  final ValueChanged<AppLanguage> onChanged;

  @override
  Widget build(BuildContext context) => SegmentedButton<AppLanguage>(
    showSelectedIcon: false,
    segments: const [
      ButtonSegment(value: AppLanguage.french, label: Text('FR')),
      ButtonSegment(value: AppLanguage.tunisian, label: Text('تونسي')),
    ],
    selected: {language},
    onSelectionChanged: (value) => onChanged(value.first),
    style: SegmentedButton.styleFrom(
      textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
      visualDensity: VisualDensity.compact,
    ),
  );
}

class _BrandMark extends StatelessWidget {
  const _BrandMark({this.compact = false});
  final bool compact;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: compact ? 38 : 48,
        height: compact ? 38 : 48,
        decoration: BoxDecoration(
          color: navy,
          borderRadius: BorderRadius.circular(14),
        ),
        child: const Center(
          child: Icon(Icons.local_shipping_outlined, color: gold),
        ),
      ),
      const SizedBox(width: 10),
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          RichText(
            text: const TextSpan(
              style: TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w800,
                color: navy,
              ),
              children: [
                TextSpan(text: 'Iba'),
                TextSpan(
                  text: 'Chic',
                  style: TextStyle(color: gold),
                ),
              ],
            ),
          ),
          if (!compact)
            const Text(
              'LIVRAISON',
              style: TextStyle(
                fontSize: 10,
                letterSpacing: 1.5,
                fontWeight: FontWeight.w800,
                color: Color(0xFF69738A),
              ),
            ),
        ],
      ),
    ],
  );
}
