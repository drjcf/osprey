import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getAnalytics } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: 'AIzaSyDdYiU9XvhN0NqVhV1_lWcI-MXfaX82jmY',
  authDomain: 'cosknow.firebaseapp.com',
  projectId: 'cosknow',
  storageBucket: 'cosknow.firebasestorage.app',
  messagingSenderId: '1013161197935',
  appId: '1:1013161197935:web:eada5b03a99741b585e89a',
  measurementId: 'G-YTFDWX1W0E',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const analytics = getAnalytics(app);

export { app, auth, analytics };
