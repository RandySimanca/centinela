import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { collection, query, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../src/firebase';
import { useAuth } from '../../src/context/AuthContext';
import { useRealtimeData } from '../../src/hooks/useRealtimeData';
import { useMunicipioData } from '../../src/hooks/useMunicipioData';
import { MapPin, User as UserIcon, UserX, UserCheck, Shield, ChevronRight } from 'lucide-react-native';
import { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';

export default function Dashboard() {
    const { currentUser, userData, isAdmin, isAuthorized } = useAuth();
    const router = useRouter();
    const { stats, loading: loadingStats } = useRealtimeData();
    const { puestos, loading: loadingPuestos } = useMunicipioData();
    const [usuarios, setUsuarios] = useState([]);
    const [loadingUsers, setLoadingUsers] = useState(false);

    const loading = loadingStats || loadingPuestos || loadingUsers;

    useEffect(() => {
        if (!isAuthorized && !loading) {
            router.replace('/waiting');
        }
    }, [isAuthorized, loading]);

    useEffect(() => {
        if (!isAdmin) return;

        setLoadingUsers(true);
        const q = query(collection(db, 'usuarios'));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const usersList = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setUsuarios(usersList);
            setLoadingUsers(false);
        }, (error) => {
            console.error("Error al cargar usuarios:", error);
            setLoadingUsers(false);
        });

        return unsubscribe;
    }, [isAdmin]);

    const handleToggleBloqueo = async (user) => {
        const nuevoEstado = !user.bloqueado;
        const accion = nuevoEstado ? 'bloquear' : 'desbloquear';

        Alert.alert(
            `${accion.charAt(0).toUpperCase() + accion.slice(1)} Usuario`,
            `¿Estás seguro de que deseas ${accion} a ${user.nombre}?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Confirmar',
                    onPress: async () => {
                        try {
                            await updateDoc(doc(db, 'usuarios', user.id), {
                                bloqueado: nuevoEstado
                            });
                        } catch (error) {
                            console.error(`Error al ${accion} usuario:`, error);
                            Alert.alert('Error', `No se pudo ${accion} al usuario`);
                        }
                    }
                }
            ]
        );
    };

    const handleAutorizar = async (userId) => {
        try {
            await updateDoc(doc(db, 'usuarios', userId), {
                autorizado: true
            });
        } catch (error) {
            console.error("Error al autorizar:", error);
        }
    };

    // Encontrar el puesto asignado al usuario
    const puestoAsignado = puestos.find(p => p.id === userData?.puestoId);

    if (loading) {
        return (
            <View className="flex-1 justify-center items-center bg-slate-50">
                <ActivityIndicator size="large" color="#2563eb" />
                <Text className="mt-2 text-slate-500">Cargando estadísticas...</Text>
            </View>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-slate-50" edges={['left', 'right']}>
            <View className="flex-1">
                <ScrollView
                    className="p-4"
                    contentContainerStyle={{ paddingBottom: 100 }}
                >
                    <View className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 mb-6">
                        <View className="flex-row justify-between items-start">
                            <View className="flex-1">
                                <Text className="text-slate-500 text-sm mb-1">Bienvenido a Centinela,</Text>
                                <Text className="text-xl font-bold text-slate-900" numberOfLines={1}>
                                    {userData?.nombre || currentUser?.email}
                                </Text>
                            </View>
                            <View className={`px-3 py-1 rounded-full ${userData?.rol === 'admin' ? 'bg-blue-100' : 'bg-slate-100'}`}>
                                <Text className={`text-[10px] font-bold uppercase ${userData?.rol === 'admin' ? 'text-blue-600' : 'text-slate-600'}`}>
                                    {userData?.rol || 'Usuario'}
                                </Text>
                            </View>
                        </View>

                        {puestoAsignado && (
                            <View className="mt-4 pt-4 border-t border-slate-50 flex-row items-center">
                                <View className="bg-blue-50 p-2 rounded-xl mr-3">
                                    <MapPin size={18} color="#2563eb" />
                                </View>
                                <View>
                                    <Text className="text-slate-400 text-[10px] uppercase font-bold">Puesto Asignado</Text>
                                    <Text className="text-slate-700 font-semibold">{puestoAsignado.nombre}</Text>
                                </View>
                            </View>
                        )}
                    </View>

                    <View className="bg-blue-600 p-6 rounded-3xl shadow-lg mb-6">
                        <Text className="text-white/80 text-sm mb-1">Total Votos Procesados</Text>
                        <Text className="text-4xl font-bold text-white">
                            {stats?.totalVotos?.toLocaleString() || '0'}
                        </Text>
                        <View className="mt-4 pt-4 border-t border-white/20">
                            <Text className="text-white/80 text-xs text-center">
                                Votos Procesados y Sincronizados en tiempo real
                            </Text>
                        </View>
                    </View>

                    {/* Estadísticas resumidas */}
                    <Text className="text-lg font-bold text-slate-900 mb-4 px-2">Estado de Reportes</Text>
                    <View className="flex-row flex-wrap justify-between">
                        <View className="bg-white w-[48%] p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
                            <Text className="text-slate-500 text-xs mb-1">Mesas Reportadas</Text>
                            <Text className="text-2xl font-bold text-green-600">
                                {stats?.mesasContabilizadas || '0'}
                            </Text>
                        </View>
                        <View className="bg-white w-[48%] p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
                            <Text className="text-slate-500 text-xs mb-1">Mesas Pendientes</Text>
                            <Text className="text-2xl font-bold text-orange-500">
                                {stats?.mesasPendientes || '0'}
                            </Text>
                        </View>
                    </View>

                    {/* Última actualización */}
                    {stats?.ultimaActualizacion && (
                        <Text className="text-slate-400 text-[10px] text-center mt-4 mb-2">
                            Última actualización: {new Date(stats.ultimaActualizacion.seconds * 1000).toLocaleString()}
                        </Text>
                    )}

                    {/* Gestión de Usuarios para Administradores */}
                    {isAdmin && (
                        <View className="mt-8">
                            <View className="flex-row justify-between items-center mb-4 px-2">
                                <Text className="text-lg font-bold text-slate-900">Gestión de Usuarios</Text>
                                <View className="bg-blue-100 px-2 py-0.5 rounded-full">
                                    <Text className="text-[10px] font-bold text-blue-600 uppercase">Admin</Text>
                                </View>
                            </View>

                            <View className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                                {usuarios.length === 0 ? (
                                    <View className="p-8 items-center">
                                        <Text className="text-slate-400 italic">No hay usuarios registrados</Text>
                                    </View>
                                ) : (
                                    usuarios
                                        .filter(u => u.email !== 'admin@centinela.com')
                                        .map((user, index) => (
                                            <View
                                                key={user.id}
                                                className={`p-4 flex-row items-center justify-between ${index !== usuarios.length - 1 ? 'border-b border-slate-50' : ''}`}
                                            >
                                                <View className="flex-row items-center flex-1">
                                                    <View className={`w-10 h-10 rounded-full items-center justify-center mr-3 ${user.bloqueado ? 'bg-slate-200' : 'bg-blue-50'}`}>
                                                        <Text className={`font-bold ${user.bloqueado ? 'text-slate-500' : 'text-blue-600'}`}>
                                                            {user.nombre?.charAt(0).toUpperCase() || '?'}
                                                        </Text>
                                                    </View>
                                                    <View className="flex-1">
                                                        <Text className={`font-semibold text-sm ${user.bloqueado ? 'text-slate-400 line-through' : 'text-slate-900'}`} numberOfLines={1}>
                                                            {user.nombre}
                                                        </Text>
                                                        <Text className="text-slate-500 text-[10px]" numberOfLines={1}>
                                                            {user.email}
                                                        </Text>
                                                        <View className="flex-row mt-1">
                                                            {user.bloqueado && (
                                                                <View className="bg-red-50 px-2 rounded-full mr-1">
                                                                    <Text className="text-red-600 text-[8px] font-bold uppercase">Bloqueado</Text>
                                                                </View>
                                                            )}
                                                            {!user.autorizado && !user.bloqueado && (
                                                                <View className="bg-orange-50 px-2 rounded-full mr-1">
                                                                    <Text className="text-orange-600 text-[8px] font-bold uppercase">Pendiente</Text>
                                                                </View>
                                                            )}
                                                            {user.autorizado && !user.bloqueado && (
                                                                <View className="bg-green-50 px-2 rounded-full mr-1">
                                                                    <Text className="text-green-600 text-[8px] font-bold uppercase">Activo</Text>
                                                                </View>
                                                            )}
                                                        </View>
                                                    </View>
                                                </View>

                                                <View className="flex-row items-center">
                                                    {!user.autorizado && !user.bloqueado && (
                                                        <TouchableOpacity
                                                            onPress={() => handleAutorizar(user.id)}
                                                            className="bg-green-100 p-2 rounded-xl mr-2"
                                                        >
                                                            <UserCheck size={18} color="#16a34a" />
                                                        </TouchableOpacity>
                                                    )}
                                                    <TouchableOpacity
                                                        onPress={() => handleToggleBloqueo(user)}
                                                        className={`p-2 rounded-xl ${user.bloqueado ? 'bg-blue-100' : 'bg-red-50'}`}
                                                    >
                                                        {user.bloqueado ? (
                                                            <UserCheck size={18} color="#2563eb" />
                                                        ) : (
                                                            <UserX size={18} color="#dc2626" />
                                                        )}
                                                    </TouchableOpacity>
                                                </View>
                                            </View>
                                        ))
                                )}
                            </View>
                        </View>
                    )}
                </ScrollView>
            </View>
        </SafeAreaView>
    );
}
