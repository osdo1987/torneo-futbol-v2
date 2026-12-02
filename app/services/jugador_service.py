import re
import unicodedata

from marshmallow import ValidationError
from app.extensions import db
from app.models.equipo import Equipo
from app.models.jugador import Jugador
from app.schemas.jugador_schema import JugadorSchema


def _normalizar_documento(valor):
    """Deja solo letras y números, sin puntos, espacios ni guiones, en mayúsculas."""
    return re.sub(r'[^0-9A-Za-z]', '', (valor or '')).upper()


def _normalizar_nombre(valor):
    """Minúsculas, sin tildes y con espacios colapsados (José  PÉREZ == jose perez)."""
    texto = unicodedata.normalize('NFKD', (valor or '').strip().lower())
    texto = ''.join(c for c in texto if not unicodedata.combining(c))
    return ' '.join(texto.split())


def _fecha_iso(valor):
    return str(valor)[:10] if valor else None


class JugadorService:
    @staticmethod
    def buscar_duplicado(equipo, data, excluir_jugador_id=None):
        """Busca un jugador activo repetido en el mismo torneo.

        Prioriza el documento de identidad; si el jugador no tiene documento,
        compara nombre normalizado + fecha de nacimiento. Devuelve
        ``(jugador, motivo)`` o ``(None, None)``.
        """
        documento = _normalizar_documento(data.get('documento_identidad'))
        nombre = _normalizar_nombre(data.get('nombre'))
        fecha = _fecha_iso(data.get('fecha_nacimiento'))

        candidatos = (Jugador.query
                      .join(Equipo, Equipo.id == Jugador.equipo_id)
                      .filter(Equipo.torneo_id == equipo.torneo_id,
                              Jugador.activo.is_(True))
                      .all())
        for jugador in candidatos:
            if excluir_jugador_id and jugador.id == excluir_jugador_id:
                continue
            if documento:
                if _normalizar_documento(jugador.documento_identidad) == documento:
                    return jugador, 'documento'
                continue
            if (nombre and fecha and jugador.fecha_nacimiento
                    and _normalizar_nombre(jugador.nombre) == nombre
                    and _fecha_iso(jugador.fecha_nacimiento) == fecha):
                return jugador, 'nombre_fecha'
        return None, None

    @staticmethod
    def mensaje_duplicado(equipo, jugador, motivo, documento=None):
        if motivo == 'documento':
            doc = (documento or jugador.documento_identidad or '').strip()
            if jugador.equipo_id == equipo.id:
                return f'Ya existe un jugador registrado con el documento {doc} en este equipo'
            return (f'El documento {doc} ya está registrado para {jugador.nombre} '
                    f'en el equipo {jugador.equipo.nombre} de este torneo')
        if jugador.equipo_id == equipo.id:
            return 'Ya existe un jugador con el mismo nombre y fecha de nacimiento en este equipo'
        return (f'Ya existe un jugador con el mismo nombre y fecha de nacimiento '
                f'en el equipo {jugador.equipo.nombre} de este torneo')

    @staticmethod
    def get_all(equipo_id=None):
        q = Jugador.query
        if equipo_id:
            q = q.filter_by(equipo_id=equipo_id)
        return q.order_by(Jugador.nombre).all()

    @staticmethod
    def get_by_id(jugador_id):
        return Jugador.query.get(jugador_id)

    @staticmethod
    def validar_inscripcion_jugador(equipo, data):
        """Valida cupo, duplicado por documento y reglas de categoría (edad/comodines)
        para inscribir a un jugador en un equipo. Devuelve un mensaje de error o None."""
        from app.services.reglas import edad_desde, reglas_normalizadas
        torneo = equipo.torneo
        if not torneo.inscripciones_jugadores_abiertas and torneo.estado not in ('CREADO', 'INSCRIPCIONES_ABIERTAS'):
            return 'Inscripciones de jugadores cerradas'
        reglas = reglas_normalizadas(torneo)
        maxj = reglas.get('max_jugadores') or torneo.max_jugadores_por_equipo
        if Jugador.query.filter_by(equipo_id=equipo.id, activo=True).count() >= maxj:
            return f'Cupo de jugadores alcanzado (máximo {maxj})'
        duplicado, motivo = JugadorService.buscar_duplicado(equipo, data)
        if duplicado:
            return JugadorService.mensaje_duplicado(
                equipo, duplicado, motivo, data.get('documento_identidad'))
        emin, emax = reglas.get('edad_min'), reglas.get('edad_max')
        if emin is not None or emax is not None:
            edad = edad_desde(data.get('fecha_nacimiento'))
            if edad is None:
                return 'Se requiere fecha de nacimiento (categoría con límite de edad)'

            def cumple_cat(e):
                return (emin is None or e >= emin) and (emax is None or e <= emax)

            if not cumple_cat(edad):
                comp = reglas.get('comodines_cantidad') or 0
                cmin = reglas.get('comodines_edad_min')
                if not (comp > 0 and cmin is not None and edad > cmin):
                    return f'Edad no permitida en esta categoría ({edad} años)'
                usados = 0
                for j in Jugador.query.filter_by(equipo_id=equipo.id, activo=True).all():
                    ej = edad_desde(j.fecha_nacimiento)
                    if ej is not None and not cumple_cat(ej):
                        usados += 1
                if usados >= comp:
                    return f'Cupo de comodines agotado (máximo {comp})'
        return None

    @staticmethod
    def create(data):
        try:
            jugador = JugadorSchema().load(data)
            db.session.add(jugador)
            db.session.commit()
            return jugador, None
        except ValidationError as e:
            return None, e.messages
        except Exception as e:
            db.session.rollback()
            return None, str(e)

    @staticmethod
    def update(jugador, data):
        try:
            documento_nuevo = data.get('documento_identidad')
            documento_cambio = (
                'documento_identidad' in data
                and _normalizar_documento(documento_nuevo)
                != _normalizar_documento(jugador.documento_identidad)
            )
            # Los duplicados históricos se pueden seguir editando; solo se
            # valida cuando realmente se cambia el documento.
            if documento_cambio:
                merged = {
                    'documento_identidad': data.get('documento_identidad'),
                    'nombre': data.get('nombre', jugador.nombre),
                    'fecha_nacimiento': data.get('fecha_nacimiento', jugador.fecha_nacimiento),
                }
                duplicado, motivo = JugadorService.buscar_duplicado(
                    jugador.equipo, merged, excluir_jugador_id=jugador.id)
                if duplicado:
                    return None, JugadorService.mensaje_duplicado(
                        jugador.equipo, duplicado, motivo, merged['documento_identidad'])
            for key, value in data.items():
                if key in ('id', 'equipo_id', 'created_at', 'updated_at', 'activo'):
                    continue
                setattr(jugador, key, value)
            db.session.commit()
            return jugador, None
        except Exception as e:
            db.session.rollback()
            return None, str(e)

    @staticmethod
    def importar_masivo(equipo, lista):
        """Crea jugadores en lote para un equipo respetando cupo, edad/categoría,
        comodines y duplicados por documento. Devuelve {'creados', 'errores', 'total'}."""
        from app.services.reglas import edad_desde, reglas_normalizadas
        torneo = equipo.torneo
        reglas = reglas_normalizadas(torneo)
        maxj = reglas.get('max_jugadores') or torneo.max_jugadores_por_equipo
        emin, emax = reglas.get('edad_min'), reglas.get('edad_max')
        comp = reglas.get('comodines_cantidad') or 0
        cmin = reglas.get('comodines_edad_min')

        def cumple_cat(e):
            return (emin is None or e >= emin) and (emax is None or e <= emax)

        activos = Jugador.query.filter_by(equipo_id=equipo.id, activo=True).all()
        cupo_usado = len(activos)
        comodines_usados = 0
        if emin is not None or emax is not None:
            for j in activos:
                ej = edad_desde(j.fecha_nacimiento)
                if ej is not None and not cumple_cat(ej):
                    comodines_usados += 1

        creados = 0
        errores = []
        try:
            for raw in lista:
                fila = raw.get('_fila') or 1
                data = {k: v for k, v in raw.items() if k != '_fila'}
                if cupo_usado >= maxj:
                    errores.append({'fila': fila, 'error': f'Cupo de jugadores alcanzado (máximo {maxj})'})
                    continue

                duplicado, motivo = JugadorService.buscar_duplicado(equipo, data)
                if duplicado:
                    errores.append({
                        'fila': fila,
                        'error': JugadorService.mensaje_duplicado(
                            equipo, duplicado, motivo, data.get('documento_identidad')),
                    })
                    continue

                try:
                    jugador = JugadorSchema().load({**data, 'equipo_id': equipo.id})
                except ValidationError as exc:
                    msgs = []
                    for k, v in exc.messages.items():
                        msgs.append(f'{k}: {" ".join(map(str, v)) if isinstance(v, list) else v}')
                    errores.append({'fila': fila, 'error': '; '.join(msgs)})
                    continue

                if emin is not None or emax is not None:
                    edad = edad_desde(data.get('fecha_nacimiento'))
                    if edad is None:
                        errores.append({'fila': fila, 'error': 'Se requiere fecha de nacimiento (categoría con límite de edad)'})
                        continue
                    if not cumple_cat(edad):
                        if not (comp > 0 and cmin is not None and edad > cmin):
                            errores.append({'fila': fila, 'error': f'Edad no permitida en esta categoría ({edad} años)'})
                            continue
                        if comodines_usados >= comp:
                            errores.append({'fila': fila, 'error': f'Cupo de comodines agotado (máximo {comp})'})
                            continue
                        comodines_usados += 1

                db.session.add(jugador)
                cupo_usado += 1
                creados += 1
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            return {'creados': 0, 'errores': [{'fila': 0, 'error': f'Error inesperado: {e}'}], 'total': len(lista)}
        return {'creados': creados, 'errores': errores, 'total': len(lista)}

    @staticmethod
    def liberar(jugador):
        """Libera a un jugador (equivalente a set activo = False en el dominio original)."""
        jugador.activo = False
        db.session.commit()
        return jugador, None

    @staticmethod
    def delete(jugador):
        db.session.delete(jugador)
        db.session.commit()
        return True