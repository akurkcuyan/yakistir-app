import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
    apiKey: "AIzaSyD9kjqb-qJ4utRQGQrT4c96qdbDVW83JeY",
    authDomain: "yakistir-app.firebaseapp.com",
    projectId: "yakistir-app",
    storageBucket: "yakistir-app.firebasestorage.app",
    messagingSenderId: "789361179022",
    appId: "1:789361179022:web:f8881b02332a4681378cdf"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
