import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { LayoutDashboard, FileText, CheckSquare, Users, LineChart } from 'lucide-react-native';

// Import de tes écrans
import HomeScreen from '../screens/HomeScreen';
import RegulationsScreen from '../screens/RegulationsScreen';
import TasksScreen from '../screens/TasksScreen';
import TeamScreen from '../screens/TeamScreen';
import PerformanceScreen from '../screens/PerformanceScreen';

const Tab = createBottomTabNavigator();

export default function ManagerTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          let iconName;
          if (route.name === 'Dashboard') return <LayoutDashboard size={size} color={color} />;
          if (route.name === 'Veille') return <FileText size={size} color={color} />;
          if (route.name === 'Tâches') return <CheckSquare size={size} color={color} />;
          if (route.name === 'Équipe') return <Users size={size} color={color} />;
          if (route.name === 'Stats') return <LineChart size={size} color={color} />;
        },
        tabBarActiveTintColor: '#2da464', // Le vert REGLO
        tabBarInactiveTintColor: '#94a39b',
        tabBarStyle: { height: 70, paddingBottom: 10, paddingTop: 10 },
        headerShown: true, // On garde le header pour le titre de la page
        headerStyle: { backgroundColor: '#fcfdfc', elevation: 0, shadowOpacity: 0 },
        headerTitleStyle: { fontWeight: '900', color: '#001a0d' }
      })}
    >
      <Tab.Screen name="Dashboard" component={HomeScreen} />
      <Tab.Screen name="Veille" component={RegulationsScreen} />
      <Tab.Screen name="Tâches" component={TasksScreen} />
      <Tab.Screen name="Équipe" component={TeamScreen} />
      <Tab.Screen name="Stats" component={PerformanceScreen} />
    </Tab.Navigator>
  );
}