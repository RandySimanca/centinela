import React, { useState, useMemo, useRef } from 'react';
import { View, Text, ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { doc, setDoc, getDoc, updateDoc, writeBatch, increment } from 'firebase/firestore';
import { db } from '../../src/firebase';
import { useAuth } from '../../src/context/AuthContext';
import { useMunicipioData } from '../../src/hooks/useMunicipioData';
import { useRealtimeData } from '../../src/hooks/useRealtimeData';
import { Button, Input } from '../../src/components/ui';
import { Select } from '../../src/components/Select';
import { ImagePickerE14 } from '../../src/components/ImagePickerE14';
import { Save, AlertCircle, CheckCircle2 } from 'lucide-react-native';

export default function IngresoVotos() {
    const { currentUser, userData, isBlocked } = useAuth();
    const { puestos, mesas, candidates, loading: loadingData } = useMunicipioData();
    const { reportedMesaIds } = useRealtimeData();
    const [localReportedIds, setLocalReportedIds] = useState([]);
    const [loading, setLoading] = useState(false);
    const submittingRef = useRef(false);
    const router = useRouter();

    // Estados del formulario
    const [selectedPuesto, setSelectedPuesto] = useState('');
    const [selectedMesa, setSelectedMesa] = useState('');
    const [votantesFQ11, setVotantesFQ11] = useState('');
    const [votosUrna, setVotosUrna] = useState('');
    const [votosIncinerados, setVotosIncinerados] = useState('');
    const [votosBlanco, setVotosBlanco] = useState('');
    const [votosNulos, setVotosNulos] = useState('');
    const [votosNoMarcados, setVotosNoMarcados] = useState('');
    const [votosPorCandidato, setVotosPorCandidato] = useState({});
    // State for the photo
    const [fotoE14, setFotoE14] = useState([]);

    const mesasReportadasSet = useMemo(
        () => new Set([...reportedMesaIds, ...localReportedIds]),
        [reportedMesaIds, localReportedIds]
    );

    // Filtrar mesas según puesto y EXCLUIR las que ya fueron reportadas
    const mesasFiltradas = mesas.filter(m =>
        m.puestoId === selectedPuesto &&
        !mesasReportadasSet.has(m.id)
    );

    const mesaYaReportada = Boolean(selectedMesa) && mesasReportadasSet.has(selectedMesa);

    const resetFormulario = () => {
        setSelectedMesa('');
        setVotantesFQ11('');
        setVotosUrna('');
        setVotosIncinerados('');
        setVotosBlanco('');
        setVotosNulos('');
        setVotosNoMarcados('');
        setVotosPorCandidato({});
        setFotoE14([]);
    };

    // Cálculos de validación (Igual que en Web)
    const calcularSumaTotal = () => {
        let suma = 0;
        candidates.forEach(cand => {
            suma += parseInt(votosPorCandidato[cand.id]) || 0;
        });
        suma += parseInt(votosBlanco) || 0;
        suma += parseInt(votosNulos) || 0;
        suma += parseInt(votosNoMarcados) || 0;
        return suma;
    };

    const sumaTotalE14 = calcularSumaTotal();
    const habilitadosQ11 = parseInt(votantesFQ11) || 0;
    const votosEnUrna = parseInt(votosUrna) || 0;
    const incinerados = parseInt(votosIncinerados) || 0;
    const urnaNormalizada = votosEnUrna - incinerados;

    const diferenciaE14Urna = sumaTotalE14 - urnaNormalizada;
    const superaHabilitados = urnaNormalizada > habilitadosQ11;

    // Nueva validación de nivelación
    let estadoNivelacion = 'normal'; // normal, error_exceso, error_falta, validado
    let mensajeNivelacion = '';

    if (votosEnUrna > habilitadosQ11) {
        if (urnaNormalizada > habilitadosQ11) {
            estadoNivelacion = 'error_exceso';
            mensajeNivelacion = `Faltan incinerar ${urnaNormalizada - habilitadosQ11} votos`;
        } else if (urnaNormalizada < habilitadosQ11) {
            estadoNivelacion = 'error_falta';
            mensajeNivelacion = `Se incineró ${habilitadosQ11 - urnaNormalizada} votos de más`;
        } else {
            estadoNivelacion = 'validado';
            mensajeNivelacion = 'Nivelada Correctamente';
        }
    } else if (incinerados > 0) {
        estadoNivelacion = 'error_falta'; // Incineración innecesaria reduce urna por debajo de lo real
        mensajeNivelacion = 'No se requiere incinerar';
    }

    const estaCuadrada = diferenciaE14Urna === 0 && estadoNivelacion !== 'error_exceso' && estadoNivelacion !== 'error_falta' && selectedMesa !== '';

    const handleSubmit = async () => {
        if (submittingRef.current || loading) return;

        if (isBlocked) {
            Alert.alert('Error', 'Tu cuenta está bloqueada y no puedes enviar reportes.');
            return;
        }

        if (mesaYaReportada) {
            Alert.alert('Mesa ya informada', 'Esta mesa ya fue informada y no puede volver a enviarse.');
            setSelectedMesa('');
            return;
        }

        if (!estaCuadrada) {
            Alert.alert('Error', 'El acta no está cuadrada correctamente.');
            return;
        }

        const mesaIdEnvio = selectedMesa;
        const puestoIdEnvio = selectedPuesto;
        const fotosEnvio = fotoE14 ? [...fotoE14] : [];

        try {
            submittingRef.current = true;
            setLoading(true);
            console.log("[IngresoVotos] Iniciando proceso de guardado...");

            const mesaRef = doc(db, 'conteos', mesaIdEnvio);
            const mesaSnap = await getDoc(mesaRef);
            if (mesaSnap.exists()) {
                setLocalReportedIds(prev => (prev.includes(mesaIdEnvio) ? prev : [...prev, mesaIdEnvio]));
                setSelectedMesa('');
                Alert.alert('Mesa ya informada', 'Esta mesa ya fue contabilizada y no puede volver a enviarse.');
                return;
            }

            const mesaData = mesas.find(m => m.id === mesaIdEnvio);

            // Usamos ISO string en lugar de serverTimestamp para evitar dependencias de red
            const timestampLocal = new Date().toISOString();

            const conteoData = {
                mesaId: mesaIdEnvio,
                puestoId: puestoIdEnvio,
                numeroMesa: mesaData.numero,
                numeroGlobal: mesaData.numeroGlobal,
                votantesFQ11: habilitadosQ11,
                votosUrna: votosEnUrna,
                votosIncinerados: incinerados,
                porCandidato: {},
                votosBlanco: parseInt(votosBlanco) || 0,
                votosNulos: parseInt(votosNulos) || 0,
                votosNoMarcados: parseInt(votosNoMarcados) || 0,
                sumaTotal: sumaTotalE14,
                timestamp: timestampLocal,
                reportadoPor: currentUser.uid,
                reportadoPorNombre: userData?.nombre || 'Desconocido',
                // Metadatos de fotos (el contenido se guarda en subcolección)
                hasPhotos: fotosEnvio.length > 0,
                photoCount: fotosEnvio.length
            };

            candidates.forEach(cand => {
                conteoData.porCandidato[cand.id] = parseInt(votosPorCandidato[cand.id]) || 0;
            });

            // 2. Preparar Estadísticas
            const statsRef = doc(db, 'estadisticas', 'resumen_tiempo_real');
            const statsUpdate = {
                totalMesas: 92, // Aseguramos que siempre esté presente
                mesasContabilizadas: increment(1),
                mesasPendientes: increment(-1),
                totalVotos: increment(sumaTotalE14),
                votosBlanco: increment(parseInt(votosBlanco) || 0),
                votosNulos: increment(parseInt(votosNulos) || 0),
                votosNoMarcados: increment(parseInt(votosNoMarcados) || 0),
                ultimaActualizacion: timestampLocal
            };

            candidates.forEach(cand => {
                const votos = parseInt(votosPorCandidato[cand.id]) || 0;
                if (votos > 0) {
                    if (!statsUpdate.porCandidato) statsUpdate.porCandidato = {};
                    statsUpdate.porCandidato[cand.id] = increment(votos);
                }
            });

            // Guardado atómico del acta y las estadísticas para evitar duplicados o descuadres
            const batch = writeBatch(db);
            batch.set(mesaRef, conteoData);
            batch.set(statsRef, statsUpdate, { merge: true });
            await batch.commit();

            // Bloquear inmediatamente la mesa en el cliente y limpiar el formulario
            setLocalReportedIds(prev => (prev.includes(mesaIdEnvio) ? prev : [...prev, mesaIdEnvio]));
            resetFormulario();

            // 3. Actualizar progreso del puesto y guardar fotos en segundo plano
            const puestoRef = doc(db, 'municipios', 'pueblo-nuevo', 'puestos', puestoIdEnvio);
            const updatePuestoPromise = updateDoc(puestoRef, {
                mesasContabilizadas: increment(1)
            }).catch(err => {
                console.error("❌ [IngresoVotos] ERROR al actualizar PUESTO:", err);
            });

            const photoPromises = fotosEnvio.map((base64String, index) => {
                const photoRef = doc(db, 'conteos', mesaIdEnvio, 'fotos', index.toString());
                return setDoc(photoRef, {
                    base64: base64String,
                    index: index,
                    timestamp: timestampLocal
                }).catch(err => {
                    console.error(`❌ [IngresoVotos] ERROR al guardar FOTO ${index}:`, err);
                    throw err;
                });
            });

            Promise.all([updatePuestoPromise, ...photoPromises])
                .then(() => {
                    console.log("✅ [IngresoVotos] Transacción completa: Acta, Stats y Fotos guardadas.");
                })
                .catch(err => {
                    console.error("⚠️ [IngresoVotos] Error en operación secundaria:", err);
                });

            Alert.alert(
                'Éxito',
                'Reporte enviado correctamente.',
                [{ text: 'Entendido', onPress: () => router.push('/(tabs)/dashboard') }]
            );

        } catch (error) {
            console.error("[IngresoVotos] Error fatal:", error);
            if (error?.code === 'permission-denied') {
                setLocalReportedIds(prev => (prev.includes(mesaIdEnvio) ? prev : [...prev, mesaIdEnvio]));
                setSelectedMesa('');
                Alert.alert('Mesa ya informada', 'Esta mesa ya fue informada previamente o no tienes permisos para enviarla.');
            } else {
                Alert.alert('Error', 'Hubo un problema al procesar el acta. Verifica tu conexión e intenta de nuevo.');
            }
        } finally {
            submittingRef.current = false;
            setLoading(false);
        }
    };

    if (loadingData) {
        return (
            <View className="flex-1 justify-center items-center">
                <ActivityIndicator size="large" color="#2563eb" />
                <Text className="mt-2 text-slate-500">Cargando datos...</Text>
            </View>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-slate-50">
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                className="flex-1"
                keyboardVerticalOffset={100}
            >
                <ScrollView
                    className="flex-1 p-4"
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ paddingBottom: 100 }}
                >

                    {/* Ubicación */}
                    <View className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 mb-4">
                        <Text className="text-lg font-bold text-slate-900 mb-4">Ubicación de la Mesa</Text>
                        <Select
                            label="Puesto de Votación"
                            value={selectedPuesto}
                            options={puestos.map(p => ({ label: `${p.codigo} - ${p.nombre}`, value: p.id }))}
                            onSelect={(val) => { setSelectedPuesto(val); setSelectedMesa(''); }}
                        />
                        <Select
                            label="Número de Mesa"
                            value={selectedMesa}
                            options={mesasFiltradas.map(m => ({ label: `Mesa #${m.numero} (Global: ${m.numeroGlobal})`, value: m.id }))}
                            onSelect={setSelectedMesa}
                            disabled={!selectedPuesto}
                            placeholder={selectedPuesto ? "Selecciona la mesa" : "Primero elige puesto"}
                            error={mesaYaReportada ? 'Esta mesa ya fue informada y no puede volver a enviarse.' : undefined}
                        />
                    </View>

                    {/* Datos Generales Urna */}
                    <View className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 mb-4">
                        <Text className="text-lg font-bold text-slate-900 mb-4">Datos de la Urna</Text>
                        <Input
                            label="Habilitados E-11"
                            value={votantesFQ11}
                            onChangeText={setVotantesFQ11}
                            keyboardType="numeric"
                            placeholder="0"
                        />
                        <View className="flex-row justify-between">
                            <View className="w-[48%]">
                                <Input
                                    label="Votos en Urna"
                                    value={votosUrna}
                                    onChangeText={setVotosUrna}
                                    keyboardType="numeric"
                                    placeholder="0"
                                />
                            </View>
                            <View className="w-[48%]">
                                <Input
                                    label="Votos Incinerados"
                                    value={votosIncinerados}
                                    onChangeText={setVotosIncinerados}
                                    keyboardType="numeric"
                                    placeholder="0"
                                />
                            </View>
                        </View>

                        <View className={`${(estadoNivelacion.startsWith('error')) ? 'bg-red-50' : (estadoNivelacion === 'validado' ? 'bg-green-50' : 'bg-blue-50')} p-4 rounded-2xl`}>
                            <View className="flex-row justify-between mb-1">
                                <Text className={`${(estadoNivelacion.startsWith('error')) ? 'text-red-700' : (estadoNivelacion === 'validado' ? 'text-green-700' : 'text-blue-700')} font-medium`}>Urna Nivelada:</Text>
                                <Text className={`${(estadoNivelacion.startsWith('error')) ? 'text-red-800' : (estadoNivelacion === 'validado' ? 'text-green-800' : 'text-blue-800')} font-bold`}>{urnaNormalizada}</Text>
                            </View>
                            {mensajeNivelacion ? (
                                <Text className="text-xs text-red-600 italic text-right">{mensajeNivelacion}</Text>
                            ) : null}
                        </View>
                    </View>

                    {/* Votos por Candidato */}
                    <View className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 mb-4">
                        <Text className="text-lg font-bold text-slate-900 mb-4">Votos por Candidato</Text>
                        {candidates.map(cand => (
                            <Input
                                key={cand.id}
                                label={cand.nombre}
                                value={votosPorCandidato[cand.id] || ''}
                                onChangeText={(val) => setVotosPorCandidato({ ...votosPorCandidato, [cand.id]: val })}
                                keyboardType="numeric"
                                placeholder="0"
                            />
                        ))}
                    </View>

                    {/* Otros Votos */}
                    <View className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 mb-4">
                        <Text className="text-lg font-bold text-slate-900 mb-4">Otros Resultados</Text>
                        <Input label="Votos en Blanco" value={votosBlanco} onChangeText={setVotosBlanco} keyboardType="numeric" placeholder="0" />
                        <Input label="Votos Nulos" value={votosNulos} onChangeText={setVotosNulos} keyboardType="numeric" placeholder="0" />
                        <Input label="Votos No Marcados" value={votosNoMarcados} onChangeText={setVotosNoMarcados} keyboardType="numeric" placeholder="0" />
                    </View>

                    {/* Captura de Foto del Formulario E-14 */}
                    <View className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 mb-4">
                        <ImagePickerE14
                            onImageSelected={setFotoE14}
                            currentImages={fotoE14}
                        />
                    </View>

                    {/* Resumen Final */}
                    <View className={`p-6 rounded-3xl mb-8 border-2 ${estaCuadrada ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                        <View className="flex-row justify-between items-center mb-2">
                            <Text className="text-slate-900 font-bold">Total Acta E-14:</Text>
                            <Text className={`text-3xl font-bold ${estaCuadrada ? 'text-green-600' : 'text-red-600'}`}>{sumaTotalE14}</Text>
                        </View>

                        {!estaCuadrada && selectedMesa !== '' && (
                            <View className="flex-row items-center mt-2">
                                <AlertCircle size={16} color="#dc2626" />
                                <Text className="text-red-600 text-xs ml-2">
                                    {superaHabilitados
                                        ? `Excede habilitados (${habilitadosQ11})`
                                        : `No coincide con Urna Normalizada (${urnaNormalizada})`}
                                </Text>
                            </View>
                        )}

                        {estaCuadrada && (
                            <View className="flex-row items-center mt-2">
                                <CheckCircle2 size={16} color="#16a34a" />
                                <Text className="text-green-600 text-xs ml-2">Acta Cuadrada Exitosamente</Text>
                            </View>
                        )}
                    </View>

                    <Button
                        title="Enviar Reporte E-14"
                        onPress={handleSubmit}
                        isLoading={loading}
                        disabled={!estaCuadrada || mesaYaReportada}
                        className="mb-10"
                    />

                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
