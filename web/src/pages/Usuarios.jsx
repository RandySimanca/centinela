import { useState, useEffect, useMemo } from "react";
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { db, crearUsuarioDesdeAdmin } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useMunicipioData } from "../hooks/useMunicipioData";
import { DashboardLayout } from "../components/layout/DashboardLayout";
import { Input } from "../components/ui/Input";
import { Select } from "../components/ui/Select";
import { Button } from "../components/ui/Button";
import { UserCheck, UserX, Clock, Shield, Search, Trash2, UserPlus, X, Eye, EyeOff } from "lucide-react";

const FORM_INICIAL = {
    nombre: "",
    email: "",
    telefono: "",
    password: "",
    rol: "testigo",
    puestoId: "",
    mesa: "0",
    autorizado: true
};

function traducirErrorCreacion(error) {
    switch (error?.code) {
        case "auth/email-already-in-use":
            return "Ese correo electrónico ya está registrado.";
        case "auth/invalid-email":
            return "El correo electrónico no tiene un formato válido.";
        case "auth/weak-password":
            return "La contraseña debe tener al menos 6 caracteres.";
        case "permission-denied":
            return "No tienes permisos para crear el perfil de usuario.";
        default:
            return error?.message || "No se pudo crear el usuario.";
    }
}

export default function Usuarios() {
    const { isAdmin } = useAuth();
    const { puestos, mesas } = useMunicipioData();
    const [usuarios, setUsuarios] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filtro, setFiltro] = useState("todos"); // todos, pendientes, autorizados
    const [busqueda, setBusqueda] = useState("");
    const [modalAbierto, setModalAbierto] = useState(false);
    const [formUsuario, setFormUsuario] = useState(FORM_INICIAL);
    const [mostrarPassword, setMostrarPassword] = useState(false);
    const [creando, setCreando] = useState(false);
    const [errorCreacion, setErrorCreacion] = useState("");
    const [mensajeExito, setMensajeExito] = useState("");

    useEffect(() => {
        const q = query(collection(db, "usuarios"));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const usersList = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setUsuarios(usersList);
            setLoading(false);
        });

        return unsubscribe;
    }, []);

    const handleAutorizar = async (userId) => {
        try {
            await updateDoc(doc(db, "usuarios", userId), {
                autorizado: true,
                fechaAutorizacion: serverTimestamp()
            });
        } catch (error) {
            console.error("Error al autorizar usuario:", error);
            alert("Error al autorizar al usuario");
        }
    };

    const handleToggleBloqueo = async (user) => {
        const nuevoEstado = !user.bloqueado;
        const accion = nuevoEstado ? "bloquear" : "desbloquear";

        if (window.confirm(`¿Estás seguro de que deseas ${accion} a este usuario?`)) {
            try {
                await updateDoc(doc(db, "usuarios", user.id), {
                    bloqueado: nuevoEstado
                });
            } catch (error) {
                console.error(`Error al ${accion} usuario:`, error);
                alert(`Error al ${accion} al usuario`);
            }
        }
    };

    const handleEliminar = async (userId) => {
        if (window.confirm("¿Estás seguro de que deseas eliminar permanentemente a este usuario? Esta acción no se puede deshacer.")) {
            try {
                await deleteDoc(doc(db, "usuarios", userId));
                alert("Usuario eliminado exitosamente.");
            } catch (error) {
                console.error("Error al eliminar usuario:", error);
                alert("Error al eliminar al usuario.");
            }
        }
    };

    const puestosOrdenados = useMemo(
        () => [...puestos].sort((a, b) => (a.nombre || "").localeCompare(b.nombre || "")),
        [puestos]
    );

    const mesasDelPuesto = useMemo(() => {
        if (!formUsuario.puestoId) return [];
        return mesas
            .filter((m) => m.puestoId === formUsuario.puestoId)
            .sort((a, b) => (a.numero || 0) - (b.numero || 0));
    }, [mesas, formUsuario.puestoId]);

    const abrirModalCrear = () => {
        setFormUsuario(FORM_INICIAL);
        setErrorCreacion("");
        setMostrarPassword(false);
        setModalAbierto(true);
    };

    const cerrarModalCrear = () => {
        if (creando) return;
        setModalAbierto(false);
        setErrorCreacion("");
    };

    const handleCrearUsuario = async (e) => {
        e.preventDefault();
        setErrorCreacion("");
        setMensajeExito("");

        if (!formUsuario.nombre.trim() || !formUsuario.email.trim() || !formUsuario.password) {
            setErrorCreacion("Por favor completa nombre, correo electrónico y contraseña.");
            return;
        }

        if (formUsuario.password.length < 6) {
            setErrorCreacion("La contraseña debe tener al menos 6 caracteres.");
            return;
        }

        try {
            setCreando(true);
            await crearUsuarioDesdeAdmin({
                nombre: formUsuario.nombre,
                email: formUsuario.email,
                password: formUsuario.password,
                telefono: formUsuario.telefono,
                rol: formUsuario.rol,
                puestoId: formUsuario.rol === "admin" ? "" : formUsuario.puestoId,
                mesa: formUsuario.rol === "admin" ? 0 : formUsuario.mesa,
                autorizado: formUsuario.autorizado
            });
            setMensajeExito(`Usuario "${formUsuario.nombre.trim()}" (${formUsuario.email.trim().toLowerCase()}) creado exitosamente.`);
            setModalAbierto(false);
            setFormUsuario(FORM_INICIAL);
        } catch (error) {
            console.error("Error al crear usuario:", error);
            setErrorCreacion(traducirErrorCreacion(error));
        } finally {
            setCreando(false);
        }
    };

    const usuariosFiltrados = usuarios.filter(user => {
        const cumpleFiltro =
            filtro === "todos" ||
            (filtro === "pendientes" && !user.autorizado && user.rol !== 'admin') ||
            (filtro === "autorizados" && user.autorizado);

        const cumpleBusqueda =
            user.nombre?.toLowerCase().includes(busqueda.toLowerCase()) ||
            user.email?.toLowerCase().includes(busqueda.toLowerCase());

        return cumpleFiltro && cumpleBusqueda;
    });

    return (
        <DashboardLayout title="">
            {!isAdmin ? (
                <div className="flex items-center justify-center min-h-[60vh]">
                    <div className="text-center">
                        <Shield className="w-16 h-16 mx-auto text-slate-300 mb-4" />
                        <h2 className="text-2xl font-bold text-slate-800">Acceso Denegado</h2>
                        <p className="text-slate-500 mt-2">No tienes permisos para ver esta página.</p>
                    </div>
                </div>
            ) : (
                <div className="space-y-6 animate-in fade-in duration-500">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h1 className="text-3xl font-bold text-slate-900">Gestión de Usuarios</h1>
                            <p className="text-slate-500">Autoriza y gestiona los testigos electorales.</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <Button
                                onClick={abrirModalCrear}
                                className="rounded-xl px-4 py-2.5 shadow-sm"
                            >
                                <UserPlus className="w-4 h-4 mr-2" />
                                Nuevo Usuario
                            </Button>

                            <div className="flex items-center gap-2 bg-white p-1 rounded-xl shadow-sm border border-slate-200">
                                <button
                                    onClick={() => setFiltro("todos")}
                                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${filtro === 'todos' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                                >
                                    Todos
                                </button>
                                <button
                                    onClick={() => setFiltro("pendientes")}
                                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${filtro === 'pendientes' ? 'bg-orange-500 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                                >
                                    Pendientes
                                </button>
                                <button
                                    onClick={() => setFiltro("autorizados")}
                                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${filtro === 'autorizados' ? 'bg-green-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                                >
                                    Autorizados
                                </button>
                            </div>
                        </div>
                    </div>

                    {mensajeExito && (
                        <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-2xl flex items-center justify-between gap-3">
                            <span className="text-sm font-medium">{mensajeExito}</span>
                            <button
                                onClick={() => setMensajeExito("")}
                                className="text-green-700 hover:text-green-900 p-1"
                                aria-label="Cerrar aviso"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    )}

                    <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                        <input
                            type="text"
                            placeholder="Buscar por nombre o correo..."
                            className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-2xl shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                        />
                    </div>

                    <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="bg-slate-50 border-bottom border-slate-100">
                                        <th className="px-6 py-4 text-sm font-semibold text-slate-600">Usuario</th>
                                        <th className="px-6 py-4 text-sm font-semibold text-slate-600">Contacto</th>
                                        <th className="px-6 py-4 text-sm font-semibold text-slate-600">Estado</th>
                                        <th className="px-6 py-4 text-sm font-semibold text-slate-600">Fecha Registro</th>
                                        <th className="px-6 py-4 text-sm font-semibold text-slate-600 text-right">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {loading ? (
                                        <tr>
                                            <td colSpan="5" className="px-6 py-12 text-center text-slate-400">
                                                Cargando usuarios...
                                            </td>
                                        </tr>
                                    ) : usuariosFiltrados.length === 0 ? (
                                        <tr>
                                            <td colSpan="5" className="px-6 py-12 text-center text-slate-400">
                                                No se encontraron usuarios.
                                            </td>
                                        </tr>
                                    ) : (
                                        usuariosFiltrados.map((user) => (
                                            <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold uppercase ${user.bloqueado ? 'bg-slate-200 text-slate-500' : 'bg-blue-100 text-blue-600'}`}>
                                                            {user.nombre?.charAt(0)}
                                                        </div>
                                                        <div>
                                                            <p className={`font-semibold ${user.bloqueado ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{user.nombre}</p>
                                                            <p className="text-xs text-blue-600 font-medium uppercase">{user.rol}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <p className="text-sm text-slate-600">{user.email}</p>
                                                    <p className="text-xs text-slate-400">{user.telefono}</p>
                                                </td>
                                                <td className="px-6 py-4">
                                                    {user.rol === 'admin' ? (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">
                                                            <Shield className="w-3 h-3" /> Siempre Autorizado
                                                        </span>
                                                    ) : user.bloqueado ? (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700">
                                                            <UserX className="w-3 h-3" /> Bloqueado
                                                        </span>
                                                    ) : user.autorizado ? (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-green-50 text-green-700">
                                                            <UserCheck className="w-3 h-3" /> Autorizado
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-orange-50 text-orange-700">
                                                            <Clock className="w-3 h-3" /> Pendiente
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4 text-sm text-slate-500">
                                                    {user.fechaRegistro?.toDate().toLocaleDateString()}
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="flex justify-end gap-2">
                                                        {!user.autorizado && user.rol !== 'admin' && (
                                                            <button
                                                                onClick={() => handleAutorizar(user.id)}
                                                                className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                                                title="Autorizar"
                                                            >
                                                                <UserCheck className="w-5 h-5" />
                                                            </button>
                                                        )}
                                                        {user.rol !== 'admin' && (
                                                            <button
                                                                onClick={() => handleToggleBloqueo(user)}
                                                                className={`p-2 rounded-lg transition-colors ${user.bloqueado ? 'text-blue-600 hover:bg-blue-50' : 'text-red-500 hover:bg-red-50'}`}
                                                                title={user.bloqueado ? "Desbloquear" : "Bloquear"}
                                                            >
                                                                {user.bloqueado ? <UserCheck className="w-5 h-5" /> : <UserX className="w-5 h-5" />}
                                                            </button>
                                                        )}
                                                        {user.rol !== 'admin' && (
                                                            <button
                                                                onClick={() => handleEliminar(user.id)}
                                                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                                title="Eliminar permanentemente"
                                                            >
                                                                <Trash2 className="w-5 h-5" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {isAdmin && modalAbierto && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-slate-200 dark:border-gray-700 w-full max-w-lg max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-gray-700">
                            <div className="flex items-center gap-2">
                                <UserPlus className="w-5 h-5 text-blue-600" />
                                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Crear Nuevo Usuario</h2>
                            </div>
                            <button
                                type="button"
                                onClick={cerrarModalCrear}
                                disabled={creando}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-gray-700"
                                aria-label="Cerrar"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleCrearUsuario} className="p-6 space-y-4">
                            {errorCreacion && (
                                <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
                                    {errorCreacion}
                                </div>
                            )}

                            <Input
                                id="nuevo-nombre"
                                label="Nombre Completo *"
                                placeholder="Ej: Juan Pérez"
                                value={formUsuario.nombre}
                                onChange={(e) => setFormUsuario((prev) => ({ ...prev, nombre: e.target.value }))}
                                required
                            />

                            <Input
                                id="nuevo-email"
                                type="email"
                                label="Correo Electrónico *"
                                placeholder="usuario@correo.com"
                                value={formUsuario.email}
                                onChange={(e) => setFormUsuario((prev) => ({ ...prev, email: e.target.value }))}
                                required
                            />

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Input
                                    id="nuevo-telefono"
                                    type="tel"
                                    label="Teléfono / WhatsApp"
                                    placeholder="300 123 4567"
                                    value={formUsuario.telefono}
                                    onChange={(e) => setFormUsuario((prev) => ({ ...prev, telefono: e.target.value }))}
                                />

                                <Select
                                    id="nuevo-rol"
                                    label="Rol *"
                                    value={formUsuario.rol}
                                    onChange={(e) => setFormUsuario((prev) => ({
                                        ...prev,
                                        rol: e.target.value,
                                        autorizado: e.target.value === "admin" ? true : prev.autorizado
                                    }))}
                                >
                                    <option value="testigo">Testigo</option>
                                    <option value="admin">Administrador</option>
                                </Select>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="nuevo-password" className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                    Contraseña *
                                </label>
                                <div className="relative">
                                    <input
                                        id="nuevo-password"
                                        type={mostrarPassword ? "text" : "password"}
                                        placeholder="Mínimo 6 caracteres"
                                        minLength={6}
                                        required
                                        value={formUsuario.password}
                                        onChange={(e) => setFormUsuario((prev) => ({ ...prev, password: e.target.value }))}
                                        className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 pr-10 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setMostrarPassword((v) => !v)}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                        aria-label={mostrarPassword ? "Ocultar contraseña" : "Ver contraseña"}
                                    >
                                        {mostrarPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            {formUsuario.rol !== "admin" && (
                                <>
                                    <Select
                                        id="nuevo-puesto"
                                        label="Puesto de Votación (opcional)"
                                        value={formUsuario.puestoId}
                                        onChange={(e) => setFormUsuario((prev) => ({
                                            ...prev,
                                            puestoId: e.target.value,
                                            mesa: "0"
                                        }))}
                                    >
                                        <option value="">Sin puesto asignado</option>
                                        {puestosOrdenados.map((puesto) => (
                                            <option key={puesto.id} value={puesto.id}>
                                                {puesto.codigo ? `${puesto.codigo} - ` : ""}{puesto.nombre}
                                            </option>
                                        ))}
                                    </Select>

                                    {formUsuario.puestoId && mesasDelPuesto.length > 0 && (
                                        <Select
                                            id="nueva-mesa"
                                            label="Mesa Asignada"
                                            value={formUsuario.mesa}
                                            onChange={(e) => setFormUsuario((prev) => ({ ...prev, mesa: e.target.value }))}
                                        >
                                            <option value="0">Todas las mesas del puesto</option>
                                            {mesasDelPuesto.map((m) => (
                                                <option key={m.id} value={String(m.numero)}>
                                                    Mesa #{m.numero}{m.numeroGlobal != null ? ` (Global: ${m.numeroGlobal})` : ""}
                                                </option>
                                            ))}
                                        </Select>
                                    )}

                                    <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={formUsuario.autorizado}
                                            onChange={(e) => setFormUsuario((prev) => ({ ...prev, autorizado: e.target.checked }))}
                                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                        />
                                        <span className="text-sm text-slate-700 dark:text-gray-200">
                                            Autorizar inmediatamente para ingresar y reportar
                                        </span>
                                    </label>
                                </>
                            )}

                            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-gray-700">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={cerrarModalCrear}
                                    disabled={creando}
                                >
                                    Cancelar
                                </Button>
                                <Button
                                    type="submit"
                                    isLoading={creando}
                                >
                                    Crear Usuario
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
}
