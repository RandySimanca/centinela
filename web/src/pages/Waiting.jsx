import React from 'react';
import { useAuth } from '../context/AuthContext';
import { ShieldAlert, Clock, LogOut, ArrowLeft } from 'lucide-react';

export default function Waiting() {
    const { logout, userData, isBlocked } = useAuth();

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-slate-100 p-8 text-center">
                <div className={`mx-auto w-20 h-20 rounded-full flex items-center justify-center mb-6 ${isBlocked ? 'bg-red-100 text-red-600' : 'bg-orange-100 text-orange-600'}`}>
                    {isBlocked ? <ShieldAlert size={40} /> : <Clock size={40} />}
                </div>

                <h1 className="text-2xl font-bold text-slate-900 mb-4">
                    {isBlocked ? 'Cuenta Bloqueada' : 'Esperando Autorización'}
                </h1>

                <p className="text-slate-600 mb-8 leading-relaxed">
                    Hola <span className="font-bold text-slate-900">{userData?.nombre}</span>,
                    {isBlocked
                        ? ' tu cuenta ha sido bloqueada por un administrador. No puedes acceder al sistema en este momento.'
                        : ' tu cuenta está siendo revisada. Un administrador debe autorizar tu ingreso para poder ver los resultados.'}
                </p>

                <div className="space-y-4">
                    <button
                        onClick={() => logout()}
                        className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl font-bold transition-all shadow-lg"
                    >
                        <LogOut size={20} />
                        Cerrar Sesión
                    </button>

                    <button
                        onClick={() => window.location.href = '/login'}
                        className="w-full flex items-center justify-center gap-2 text-slate-500 hover:text-slate-700 font-medium py-2 transition-all"
                    >
                        <ArrowLeft size={18} />
                        Volver al inicio
                    </button>
                </div>

                <div className="mt-8 pt-8 border-t border-slate-100 flex items-center justify-center gap-2 text-slate-400">
                    <ShieldAlert size={16} />
                    <span className="text-xs uppercase font-bold tracking-wider">Sistema de Seguridad Centinela</span>
                </div>
            </div>
        </div>
    );
}
