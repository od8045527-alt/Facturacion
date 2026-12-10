import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-analytics.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-storage.js";

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .catch((err) => console.error("Error al registrar SW:", err));
  });
}

const firebaseConfig = {
  apiKey: "AIzaSyAk-Y2b1BSXLeDILHVngS7-i1PL10_a6Fw",
  authDomain: "proyecto-ad-3a6c2.firebaseapp.com",
  projectId: "proyecto-ad-3a6c2",
  storageBucket: "proyecto-ad-3a6c2.firebasestorage.app",
  messagingSenderId: "678982957449",
  appId: "1:678982957449:web:8390ef299a760633ee4958",
  measurementId: "G-GZDPT00J58"
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export { app, analytics, auth, db, storage };

function traducirErrorAuth(code) {
  const errores = {
    "auth/email-already-in-use": "Este correo ya está registrado. Inicia sesión o entra con Google.",
    "auth/invalid-email": "El formato del correo electrónico no es válido.",
    "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
    "auth/invalid-credential": "Correo o contraseña incorrectos.",
    "auth/user-not-found": "No existe una cuenta registrada con este correo.",
    "auth/wrong-password": "La contraseña ingresada es incorrecta.",
    "auth/popup-closed-by-user": "Se cerró la ventana de Google antes de completar el acceso.",
    "auth/operation-not-allowed": "Activa el proveedor en Firebase Console > Authentication > Sign-in method."
  };
  return errores[code] || `Error de autenticación (${code}).`;
}

async function sincronizarPerfilUsuario(user, nombreManual = "") {
  const userRef = doc(db, "usuarios", user.uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    const nuevoPerfil = {
      uid: user.uid,
      nombre: nombreManual || user.displayName || "Usuario",
      email: user.email,
      fotoURL: user.photoURL || "",
      rol: "usuario",
      proveedor: user.providerData[0]?.providerId || "password",
      creadoEn: serverTimestamp(),
      ultimoAcceso: serverTimestamp()
    };
    await setDoc(userRef, nuevoPerfil);
    return nuevoPerfil;
  }

  await setDoc(
    userRef,
    {
      ultimoAcceso: serverTimestamp(),
      fotoURL: user.photoURL || snap.data().fotoURL || ""
    },
    { merge: true }
  );
  return snap.data();
}

document.addEventListener("DOMContentLoaded", () => {
  const splashScreen = document.getElementById("splash-screen");
  const splashVideo = document.getElementById("splash-video");
  const progressFill = document.getElementById("progress-fill");
  const progressPercent = document.getElementById("progress-percent");
  const btnSkipIntro = document.getElementById("btn-skip-intro");

  const authView = document.getElementById("auth-view");
  const dashboardView = document.getElementById("dashboard-view");

  const tabLogin = document.getElementById("tab-login");
  const tabRegister = document.getElementById("tab-register");
  const formLogin = document.getElementById("form-login");
  const formRegister = document.getElementById("form-register");
  const authTitle = document.getElementById("auth-title");
  const authSubtitle = document.getElementById("auth-subtitle");
  const authMessage = document.getElementById("auth-message");

  const btnGoogleLogin = document.getElementById("btn-google-login");
  const btnGoogleRegister = document.getElementById("btn-google-register");

  const userAvatar = document.getElementById("user-avatar");
  const userNameDisplay = document.getElementById("user-name-display");
  const userRoleDisplay = document.getElementById("user-role-display");
  const welcomeName = document.getElementById("welcome-name");
  const welcomeEmail = document.getElementById("welcome-email");
  const btnLogout = document.getElementById("btn-logout");

  let introCerrada = false;

  function cerrarSplash() {
    if (introCerrada) return;
    introCerrada = true;
    progressFill.style.width = "100%";
    progressPercent.textContent = "100%";
    splashScreen.classList.add("fade-out");
    setTimeout(() => {
      splashScreen.classList.add("hidden");
    }, 600);
  }

  const intervaloProgreso = setInterval(() => {
    if (introCerrada) {
      clearInterval(intervaloProgreso);
      return;
    }
    const duracion = splashVideo.duration || 10;
    const porcentaje = Math.min(100, Math.round((splashVideo.currentTime / duracion) * 100));
    progressFill.style.width = `${porcentaje}%`;
    progressPercent.textContent = `${porcentaje}%`;

    if (porcentaje >= 100) {
      clearInterval(intervaloProgreso);
      cerrarSplash();
    }
  }, 150);

  splashVideo.addEventListener("ended", cerrarSplash);
  btnSkipIntro.addEventListener("click", cerrarSplash);
  setTimeout(cerrarSplash, 10500);

  function mostrarMensaje(texto, tipo = "error") {
    authMessage.textContent = texto;
    authMessage.className = `auth-message ${tipo}`;
  }

  function activarModo(modo) {
    authMessage.textContent = "";
    if (modo === "login") {
      tabLogin.classList.add("active");
      tabRegister.classList.remove("active");
      formLogin.classList.remove("hidden");
      formRegister.classList.add("hidden");
      authTitle.textContent = "Iniciar Sesión";
      authSubtitle.textContent = "Ingresa tus credenciales para acceder al sistema.";
    } else {
      tabRegister.classList.add("active");
      tabLogin.classList.remove("active");
      formRegister.classList.remove("hidden");
      formLogin.classList.add("hidden");
      authTitle.textContent = "Crear Cuenta";
      authSubtitle.textContent = "Regístrate con tu correo o usa tu cuenta de Google.";
    }
  }

  tabLogin.addEventListener("click", () => activarModo("login"));
  tabRegister.addEventListener("click", () => activarModo("register"));

  async function manejarAccesoGoogle() {
    btnGoogleLogin.disabled = true;
    btnGoogleRegister.disabled = true;
    mostrarMensaje("Conectando con Google...", "success");

    try {
      const resultado = await signInWithPopup(auth, googleProvider);
      await sincronizarPerfilUsuario(resultado.user);
      mostrarMensaje("Acceso concedido con Google.", "success");
    } catch (error) {
      console.error("Error Google Auth:", error);
      mostrarMensaje(traducirErrorAuth(error.code), "error");
    } finally {
      btnGoogleLogin.disabled = false;
      btnGoogleRegister.disabled = false;
    }
  }

  btnGoogleLogin.addEventListener("click", manejarAccesoGoogle);
  btnGoogleRegister.addEventListener("click", manejarAccesoGoogle);

  formLogin.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    const btnSubmit = document.getElementById("btn-login-submit");

    btnSubmit.disabled = true;
    mostrarMensaje("Verificando credenciales...", "success");

    try {
      const credencial = await signInWithEmailAndPassword(auth, email, password);
      await sincronizarPerfilUsuario(credencial.user);
    } catch (error) {
      console.error("Error Login:", error);
      mostrarMensaje(traducirErrorAuth(error.code), "error");
    } finally {
      btnSubmit.disabled = false;
    }
  });

  formRegister.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombre = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;
    const btnSubmit = document.getElementById("btn-register-submit");

    btnSubmit.disabled = true;
    mostrarMensaje("Creando tu cuenta...", "success");

    try {
      const credencial = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credencial.user, { displayName: nombre });
      await sincronizarPerfilUsuario(credencial.user, nombre);
      mostrarMensaje("Cuenta creada. Entrando...", "success");
    } catch (error) {
      console.error("Error Registro:", error);
      mostrarMensaje(traducirErrorAuth(error.code), "error");
    } finally {
      btnSubmit.disabled = false;
    }
  });

  onAuthStateChanged(auth, async (user) => {
    if (user) {
      const perfil = await sincronizarPerfilUsuario(user);
      const nombreFinal = perfil.nombre || user.displayName || user.email;

      userNameDisplay.textContent = nombreFinal;
      userRoleDisplay.textContent = `Rol: ${perfil.rol || "usuario"}`;
      welcomeName.textContent = nombreFinal;
      welcomeEmail.textContent = `Sesión iniciada como ${user.email}`;

      if (user.photoURL) {
        userAvatar.src = user.photoURL;
        userAvatar.classList.remove("hidden");
      } else {
        userAvatar.classList.add("hidden");
      }

      authView.classList.add("hidden");
      dashboardView.classList.remove("hidden");
    } else {
      dashboardView.classList.add("hidden");
      authView.classList.remove("hidden");
    }
  });

  btnLogout.addEventListener("click", async () => {
    await signOut(auth);
  });
});
