import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyATB4c74p7mTQfWk3GYjHpWcpHgaxjY_kY',
  authDomain: 'fazpramim-servicos.firebaseapp.com',
  projectId: 'fazpramim-servicos',
  storageBucket: 'fazpramim-servicos.firebasestorage.app',
  messagingSenderId: '539656073973',
  appId: '1:539656073973:web:d3071171484f6524288bbc'
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
