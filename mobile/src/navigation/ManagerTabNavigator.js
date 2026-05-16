import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Modal, FlatList, StyleSheet, Alert, TextInput } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { LayoutDashboard, FileText, CheckSquare, Users, LineChart, Bell, User, LogOut, X, Settings, Search } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import HomeScreen from '../screens/HomeScreen';
import RegulationsScreen from '../screens/RegulationsScreen';
import TasksScreen from '../screens/TasksScreen';
import TeamScreen from '../screens/TeamScreen';
import PerformanceScreen from '../screens/PerformanceScreen';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { searchService } from '../api/searchService';

const Tab = createBottomTabNavigator();

function NotificationBell() {
  const [unread, setUnread] = useState(0);
  const [visible, setVisible] = useState(false);
  const [notifications, setNotifications] = useState([]);
  
  // Récupération de l'objet de navigation pour le changement d'écran
  const navigation = useNavigation();

  useEffect(() => {
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchUnread = async () => {
    try {
      const data = await api.get('/alerts/notifications/unread_count/');
      setUnread(data.count || data.unread_count || 0);
    } catch { }
  };

  const openNotifs = async () => {
    try {
      const data = await api.get('/alerts/notifications/');
      setNotifications(Array.isArray(data) ? data : data?.results || []);
    } catch { }
    setVisible(true);
  };

  const markRead = async (id) => {
    try {
      await api.post(`/alerts/notifications/${id}/mark_as_read/`);
      fetchUnread();
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch { }
  };

  // Gestion du clic et redirection (Synchronisé avec la logique Web de ManagerLayout.jsx)
  const handleNotificationClick = async (item) => {
    // 1. On marque la notification comme lue sur le serveur si nécessaire
    if (!item.is_read) {
      await markRead(item.id);
    }

    // 2. On ferme le volet/modal des notifications
    setVisible(false);

    // 3. Extraction des métadonnées
    const metadata = item.metadata || {};

    // 4. Redirection selon la structure et le type de notification
    if (item.task) {
      // Redirige vers l'onglet 'Tâches' en passant l'ID pour le highlighter jaune
      navigation.navigate('Tâches', { highlightTaskId: item.task });
    } else if (item.notification_type === 'NEW_JOURNAL') {
      navigation.navigate('Veille', { issueCode: metadata.issue_code });
    } else if (item.notification_type === 'DOMAIN_REQUEST') {
      navigation.navigate('Équipe');
    }
  };

  return (
    <>
      <TouchableOpacity onPress={openNotifs} style={{ position: 'relative', marginRight: 8, padding: 5 }}>
        <Bell size={22} color="#001a0d" />
        {unread > 0 && (
          <View style={stylesNotif.badge}>
            <Text style={stylesNotif.badgeText}>{unread > 9 ? '9+' : unread}</Text>
          </View>
        )}
      </TouchableOpacity>
      <Modal visible={visible} transparent animationType="slide">
        <View style={stylesNotif.overlay}>
          <View style={stylesNotif.container}>
            <View style={stylesNotif.header}>
              <Text style={stylesNotif.title}>Notifications</Text>
              <TouchableOpacity onPress={() => setVisible(false)}><X size={22} color="#001a0d" /></TouchableOpacity>
            </View>
            <FlatList
              data={notifications}
              keyExtractor={(item) => item.id.toString()}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[stylesNotif.item, !item.is_read && stylesNotif.unread]}
                  // Utilisation de la nouvelle fonction de redirection globale au clic
                  onPress={() => handleNotificationClick(item)}
                >
                  <Text style={stylesNotif.notifText}>{item.message}</Text>
                  <Text style={stylesNotif.notifTime}>{item.created_at ? item.created_at.split('T')[0] : ''}</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={{ color: '#94a39b', textAlign: 'center', padding: 20 }}>Aucune notification</Text>}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const stylesNotif = StyleSheet.create({
  badge: { position: 'absolute', top: 0, right: 0, backgroundColor: '#e53935', borderRadius: 10, width: 18, height: 18, justifyContent: 'center', alignItems: 'center' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'flex-end' },
  container: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '70%', paddingBottom: 30 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#eef2f0' },
  title: { fontSize: 18, fontWeight: '800', color: '#001a0d' },
  item: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f8faf9', marginHorizontal: 20 },
  unread: { backgroundColor: '#f5fdf8', borderRadius: 12, marginHorizontal: 16, paddingHorizontal: 20 },
  notifText: { fontSize: 14, color: '#001a0d', lineHeight: 20 },
  notifTime: { fontSize: 11, color: '#94a39b', marginTop: 4 },
});

function ProfileButton() {
  const navigation = useNavigation();
  const { user, signOut } = useAuth();
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState(false);
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');

  const handleUpdate = async () => {
    try {
      await api.put('/core/me/update/', { first_name: firstName, last_name: lastName });
      Alert.alert('Succès', 'Profil mis à jour');
      setEditing(false);
    } catch { Alert.alert('Erreur', 'Mise à jour impossible'); }
  };

  return (
    <>
      <TouchableOpacity onPress={() => setVisible(true)} style={{ marginLeft: 8, padding: 5 }}>
        <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#d4f5e2', justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: '#2da464', fontWeight: 'bold', fontSize: 14 }}>
            {(user?.first_name?.[0] || user?.email?.[0] || '?').toUpperCase()}
          </Text>
        </View>
      </TouchableOpacity>
      <Modal visible={visible} transparent animationType="slide">
        <View style={stylesNotif.overlay}>
          <View style={[stylesNotif.container, { paddingBottom: 40 }]}>
            <View style={stylesNotif.header}>
              <Text style={stylesNotif.title}>Profil</Text>
              <TouchableOpacity onPress={() => setVisible(false)}><X size={22} color="#001a0d" /></TouchableOpacity>
            </View>
            <View style={{ padding: 20 }}>
              {editing ? (
                <View style={{ gap: 12 }}>
                  <TextInput style={{ backgroundColor: '#f8faf9', borderRadius: 12, padding: 14, fontSize: 15, color: '#001a0d', borderWidth: 1, borderColor: '#eef2f0' }} placeholder="Prénom" placeholderTextColor="#94a39b" value={firstName} onChangeText={setFirstName} />
                  <TextInput style={{ backgroundColor: '#f8faf9', borderRadius: 12, padding: 14, fontSize: 15, color: '#001a0d', borderWidth: 1, borderColor: '#eef2f0' }} placeholder="Nom" placeholderTextColor="#94a39b" value={lastName} onChangeText={setLastName} />
                  <TouchableOpacity style={{ backgroundColor: '#001a0d', padding: 14, borderRadius: 12, alignItems: 'center' }} onPress={handleUpdate}>
                    <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Enregistrer</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ gap: 12 }}>
                  <View style={{ gap: 4 }}>
                    <Text style={{ fontSize: 12, color: '#94a39b', fontWeight: '600' }}>Nom</Text>
                    <Text style={{ fontSize: 16, color: '#001a0d', fontWeight: '600' }}>{user?.first_name} {user?.last_name}</Text>
                  </View>
                  <View style={{ gap: 4 }}>
                    <Text style={{ fontSize: 12, color: '#94a39b', fontWeight: '600' }}>Email</Text>
                    <Text style={{ fontSize: 16, color: '#001a0d' }}>{user?.email}</Text>
                  </View>
                  <View style={{ gap: 4 }}>
                    <Text style={{ fontSize: 12, color: '#94a39b', fontWeight: '600' }}>Rôle</Text>
                    <Text style={{ fontSize: 16, color: '#2da464', fontWeight: '700' }}>{user?.role}</Text>
                  </View>
                  {user?.company_name && (
                    <View style={{ gap: 4 }}>
                      <Text style={{ fontSize: 12, color: '#94a39b', fontWeight: '600' }}>Entreprise</Text>
                      <Text style={{ fontSize: 16, color: '#001a0d' }}>{user.company_name}</Text>
                    </View>
                  )}
                  <TouchableOpacity style={{ backgroundColor: '#f8faf9', padding: 14, borderRadius: 12, alignItems: 'center', marginTop: 10 }} onPress={() => { setEditing(true); setFirstName(user?.first_name || ''); setLastName(user?.last_name || ''); }}>
                    <Text style={{ color: '#001a0d', fontWeight: '600' }}>Modifier le profil</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 12, backgroundColor: '#f8faf9', marginTop: 10 }} onPress={() => { setVisible(false); navigation.navigate('Settings'); }}>
                    <Settings size={18} color="#001a0d" />
                    <Text style={{ color: '#001a0d', fontWeight: '700' }}>Paramètres</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#fde8e8', marginTop: 10 }} onPress={() => { setVisible(false); signOut(); }}>
                    <LogOut size={18} color="#e53935" />
                    <Text style={{ color: '#e53935', fontWeight: '700' }}>Se déconnecter</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function GlobalSearch({ visible, onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const navigation = useNavigation();

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (query.length >= 2) {
        setLoading(true);
        const data = await searchService.globalSearch(query);
        setResults(data);
        setLoading(false);
      } else {
        setResults([]);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [query]);

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: 50 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderBottomColor: '#eef2f0' }}>
          <TouchableOpacity onPress={onClose} style={{ marginRight: 15 }}>
            <X size={24} color="#001a0d" />
          </TouchableOpacity>
          <TextInput
            autoFocus
            placeholder="Rechercher (lois, décrets...)"
            style={{ flex: 1, fontSize: 16, color: '#001a0d' }}
            value={query}
            onChangeText={setQuery}
          />
        </View>

        {loading ? (
          <Text style={{ textAlign: 'center', marginTop: 20, color: '#94a39b' }}>Recherche en cours...</Text>
        ) : (
          <FlatList
            data={results}
            keyExtractor={(item) => item.match_id?.toString()}
            renderItem={({ item }) => (
              <TouchableOpacity 
                style={{ padding: 15, borderBottomWidth: 1, borderBottomColor: '#f8faf9' }}
                onPress={() => {
                  onClose();
                  navigation.navigate('RegulationDetail', { matchId: item.match_id, item });
                }}
              >
                <Text style={{ fontWeight: 'bold', color: '#001a0d' }}>{item.title}</Text>
                <Text style={{ fontSize: 12, color: '#94a39b' }}>{item.nature} • {item.text_reference}</Text>
              </TouchableOpacity>
            )}
          />
        )}
      </View>
    </Modal>
  );
}

export default function ManagerTabNavigator() {
  const { userRole } = useAuth();
  const isManager = userRole === 'MANAGER';
  
  // MODIFICATION : On vérifie si l'utilisateur n'est PAS un simple LECTEUR
  const canAccessTasks = userRole !== 'LECTEUR';
  
  const insets = useSafeAreaInsets();
  const [isSearchVisible, setIsSearchVisible] = useState(false);

  return (
    <>
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          if (route.name === 'Dashboard') return <LayoutDashboard size={size} color={color} />;
          if (route.name === 'Veille') return <FileText size={size} color={color} />;
          if (route.name === 'Tâches') return <CheckSquare size={size} color={color} />;
          if (route.name === 'Équipe') return <Users size={size} color={color} />;
          if (route.name === 'Stats') return <LineChart size={size} color={color} />;
        },
        tabBarActiveTintColor: '#2da464',
        tabBarInactiveTintColor: '#94a39b',
        tabBarStyle: {
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 10,
          paddingTop: 10,
          backgroundColor: '#fff',
          borderTopColor: '#eef2f0'
        },
        headerStyle: {
          backgroundColor: '#fff',
          elevation: 0,
          shadowOpacity: 0,
          height: 80 + insets.top,
        },
        
        headerTitle: () => (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setIsSearchVisible(true)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#f3f4f6',
              borderRadius: 8, 
              paddingHorizontal: 12,
              height: 40,
              width: '110%',
            }}
          >
            <Search size={18} color="#94a39b" />
            <Text style={{ color: '#94a39b', marginLeft: 10, fontSize: 14 }}>
              Rechercher un décret...
            </Text>
          </TouchableOpacity>
        ),
        headerTitleAlign: 'center',
        headerLeft: () => (
          <View style={{ marginLeft: 15 }}>
            <ProfileButton />
          </View>
        ),
        headerRight: () => (
          <View style={{ marginRight: 15 }}>
            <NotificationBell />
          </View>
        ),
      })}
    >
      <Tab.Screen name="Dashboard" component={HomeScreen} />
      <Tab.Screen name="Veille" component={RegulationsScreen} />
      
      {/* MODIFICATION : On affiche l'écran Tâches seulement si l'utilisateur y a droit */}
      {canAccessTasks && <Tab.Screen name="Tâches" component={TasksScreen} />}
      
      {isManager && <Tab.Screen name="Équipe" component={TeamScreen} />}
      {isManager && <Tab.Screen name="Stats" component={PerformanceScreen} />}
    </Tab.Navigator>
    <GlobalSearch 
      visible={isSearchVisible} 
      onClose={() => setIsSearchVisible(false)} 
    />
    </>
  );
}