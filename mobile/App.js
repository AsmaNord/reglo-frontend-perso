import React from 'react';
import 'react-native-gesture-handler'; // Toujours en premier
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';

// Import des écrans
import LoginScreen from './src/screens/LoginScreen';
import ManagerTabNavigator from './src/navigation/ManagerTabNavigator';

const Stack = createStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator 
        initialRouteName="Login"
        screenOptions={{
          headerShown: false
        }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        
        {/* Ici, au lieu d'un seul écran Home, on charge tout le menu Manager */}
        <Stack.Screen name="Home" component={ManagerTabNavigator} />
        
      </Stack.Navigator>
    </NavigationContainer>
  );
}