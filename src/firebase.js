import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
const firebaseConfig = {
  apiKey: "AIzaSyC2iMcl0R9F4fA2ZGPGz25fRGTFI-Mw138",
  authDomain: "mencari-pusaka-nusantara.firebaseapp.com",
  projectId: "mencari-pusaka-nusantara",
  storageBucket: "mencari-pusaka-nusantara.firebasestorage.app",
  messagingSenderId: "816186240585",
  appId: "1:816186240585:web:578c3ff37c7c6d95d25998",
  measurementId: "G-76178WLE7L"
};
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);