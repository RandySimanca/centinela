import { initializeApp, deleteApp } from "firebase/app";
import { getFirestore, doc, setDoc, serverTimestamp } from "firebase/firestore";
import { getAuth, createUserWithEmailAndPassword, deleteUser, signOut } from "firebase/auth";

const firebaseConfig = {
    apiKey: "AIzaSyBMuVlNcrysYSpVzDUeQfNE53rLrPR_SzY",
    authDomain: "centinela-55dc0.firebaseapp.com",
    projectId: "centinela-55dc0",
    storageBucket: "centinela-55dc0.firebasestorage.app",
    messagingSenderId: "262532558977",
    appId: "1:262532558977:web:2398a398dfb7db9734dd80",
    measurementId: "G-LDY1BYW3RR"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

/**
 * Crea un usuario en Firebase Auth y su perfil en Firestore usando una instancia
 * secundaria temporal para no cerrar la sesión actual del administrador.
 */
export async function crearUsuarioDesdeAdmin({
    nombre,
    email,
    password,
    telefono = "",
    rol = "testigo",
    puestoId = "",
    mesa = 0,
    autorizado = true
}) {
    const secondaryApp = initializeApp(firebaseConfig, `admin-user-creator-${Date.now()}`);
    const secondaryAuth = getAuth(secondaryApp);
    const secondaryDb = getFirestore(secondaryApp);

    try {
        const { user } = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password);

        const perfil = {
            nombre: nombre.trim(),
            email: email.trim().toLowerCase(),
            telefono: telefono.trim(),
            puestoId: puestoId || "",
            mesa: Number.isFinite(Number(mesa)) ? parseInt(mesa, 10) : 0,
            rol,
            autorizado: rol === "admin" ? true : Boolean(autorizado),
            fechaRegistro: serverTimestamp()
        };

        if (perfil.autorizado) {
            perfil.fechaAutorizacion = serverTimestamp();
        }

        try {
            await setDoc(doc(secondaryDb, "usuarios", user.uid), perfil);
        } catch (firestoreError) {
            await deleteUser(user).catch(() => {});
            throw firestoreError;
        }

        return user.uid;
    } finally {
        await signOut(secondaryAuth).catch(() => {});
        await deleteApp(secondaryApp).catch(() => {});
    }
}
