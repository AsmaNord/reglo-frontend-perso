import React from 'react';
import 'react-native-gesture-handler';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import LoginScreen from './src/screens/LoginScreen';
import SignupScreen from './src/screens/SignupScreen';
import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';
import ManagerTabNavigator from './src/navigation/ManagerTabNavigator';
import RegulationDetailScreen from './src/screens/RegulationDetailScreen';
import TaskDetailScreen from './src/screens/TaskDetailScreen'; // Ce fichier doit être celui que nous avons modifié
import SettingsScreen from './src/screens/SettingsScreen';

const AuthStack = createStackNavigator();
const MainStack = createStackNavigator();

function AuthScreens() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Signup" component={SignupScreen} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    </AuthStack.Navigator>
  );
}

function MainScreens() {
  return (
    <MainStack.Navigator screenOptions={{ headerShown: false }}>
      <MainStack.Screen name="ManagerTabs" component={ManagerTabNavigator} />
      <MainStack.Screen name="RegulationDetail" component={RegulationDetailScreen} options={{ headerShown: true, headerTitle: 'Détail du texte', headerBackTitle: 'Retour', headerTintColor: '#001a0d', headerStyle: { backgroundColor: '#fcfdfc', elevation: 0, shadowOpacity: 0 } }} />
      <MainStack.Screen name="TaskDetail" component={TaskDetailScreen} options={{ headerShown: true, headerTitle: 'Détail de la tâche', headerBackTitle: 'Retour', headerTintColor: '#001a0d', headerStyle: { backgroundColor: '#fcfdfc', elevation: 0, shadowOpacity: 0 } }} />
      <MainStack.Screen name="Settings" component={SettingsScreen} options={{ headerShown: true, headerTitle: 'Paramètres', headerBackTitle: 'Retour', headerTintColor: '#001a0d', headerStyle: { backgroundColor: '#fcfdfc', elevation: 0, shadowOpacity: 0 } }} />
    </MainStack.Navigator>
  );
}

function RootNavigator() {
  const { isLoading, isSignedIn } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fcfdfc' }}>
        <ActivityIndicator size="large" color="#2da464" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {isSignedIn ? <MainScreens /> : <AuthScreens />}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}