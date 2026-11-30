from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from marshmallow import ValidationError
from app.extensions import db
from app.services.torneo_service import TorneoService
from app.services.fixture_service import FixtureService
from app.services.reglas import ReglasSchema
from app.schemas.torneo_schema import TorneoSchema
from app.schemas.equipo_schema import EquipoSchema
from app.schemas.partido_schema import PartidoSchema
from app.schemas.fase_schema import FaseSchema
from app.routes._authz import get_current_user, require_roles, ensure_torneo_organizador, ensure_management_role

torneo_bp = Blueprint('torneos', __name__)
torneo_schema = TorneoSchema()
equipo_schema = EquipoSchema()
partido_schema = PartidoSchema()
fase_schema = FaseSchema()


def _bool(value, default=True):
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    return str(value).strip().lower() in ('1', 'true', 't', 'yes', 'si', 's')


@torneo_bp.route('', methods=['GET'])
@jwt_required()
def get_torneos():
    """Lista torneos. SUPERADMIN ve todos; los demás solo los de su organizador."""
    user = get_current_user()
    if not user:
        return jsonify({'error': 'Usuario no encontrado'}), 404
    if user.role == 'SUPERADMIN':
        torneos = TorneoService.get_all()
    else:
        torneos = TorneoService.get_all(organizador_id=user.organizador_id)
    return jsonify(torneo_schema.dump(torneos, many=True)), 200


@torneo_bp.route('/<int:torneo_id>', methods=['GET'])
@jwt_required()
def get_torneo(torneo_id):
    user = get_current_user()
    torneo = TorneoService.get_by_id(torneo_id)
    if not torneo:
        return jsonify({'error': 'Torneo no encontrado'}), 404
    if not ensure_torneo_organizador(user, torneo):
        return jsonify({'error': 'No autorizado'}), 403
    return jsonify(torneo_schema.dump(torneo)), 200


@torneo_bp.route('', methods=['POST'])
@jwt_required()
@require_roles('SUPERADMIN', 'ORGANIZADOR', 'ADMIN')
def create_torneo(user):
    data = request.get_json() or {}
    # Forzar que el torneo pertenezca al organizador del usuario (salvo SUPERADMIN).
    if user.role != 'SUPERADMIN':
        if not data.get('organizador_id') or data['organizador_id'] != user.organizador_id:
            data['organizador_id'] = user.organizador_id
    torneo, error = TorneoService.create(data)
    if error:
        return jsonify({'error': error}), 400
    return jsonify(torneo_schema.dump(torneo)), 201


@torneo_bp.route('/<int:torneo_id>', methods=['PUT'])
@jwt_required()
def update_torneo(torneo_id):
    user = get_current_user()
    torneo = TorneoService.get_by_id(torneo_id)
    if not torneo:
        return jsonify({'error': 'Torneo no encontrado'}), 404
    if not ensure_torneo_organizador(user, torneo):
        return jsonify({'error': 'No autorizado'}), 403
    if not ensure_management_role(user):
        return jsonify({'error': 'No autorizado'}), 403
    data = request.get_json() or {}
    torneo, error = TorneoService.update(torneo, data)
    if error:
        return jsonify({'error': error}), 400
    return jsonify(torneo_schema.dump(torneo)), 200


@torneo_bp.route('/<int:torneo_id>/estado', methods=['POST'])
@jwt_required()
def change_estado(torneo_id):
    """Transición de estado (p. ej. CREADO -> INSCRIPCIONES_ABIERTAS)."""
    user = get_current_user()
    torneo = TorneoService.get_by_id(torneo_id)
    if not torneo:
        return jsonify({'error': 'Torneo no encontrado'}), 404
    if not ensure_torneo_organizador(user, torneo):
        return jsonify({'error': 'No autorizado'}), 403
    if not ensure_management_role(user):
        return jsonify({'error': 'No autorizado'}), 403
    data = request.get_json() or {}
    nuevo_estado = data.get('estado')
    if not nuevo_estado:
        return jsonify({'error': 'Estado requerido'}), 400
    torneo, error = TorneoService.change_estado(torneo, nuevo_estado)
    if error:
        return jsonify({'error': error}), 400
    return jsonify(torneo_schema.dump(torneo)), 200


@torneo_bp.route('/<int:torneo_id>/equipos', methods=['GET'])
@jwt_required()
def get_torneo_equipos(torneo_id):
    user = get_current_user()
    torneo = TorneoService.get_by_id(torneo_id)
    if not torneo:
        return jsonify({'error': 'Torneo no encontrado'}), 404
    if not ensure_torneo_organizador(user, torneo):
        return jsonify({'error': 'No autorizado'}), 403
    equipos = TorneoService.get_equipos(torneo_id)
    return jsonify(equipo_schema.dump(equipos, many=True)), 200


@torneo_bp.route('/<int:torneo_id>/partidos', methods=['GET'])
@jwt_required()
def get_torneo_partidos(torneo_id):
    user = get_current_user()
    torneo = TorneoService.get_by_id(torneo_id)
    if not torneo:
        return jsonify({'error': 'Torneo no encontrado'}), 404
    if not ensure_torneo_organizador(user, torneo):
        return jsonify({'error': 'No autorizado'}), 403
    fase_id = request.args.get('fase_id', type=int)
    partidos = TorneoService.get_partidos(torneo_id, fase_id=fase_id)
    return jsonify(partido_schema.dump(partidos, many=True)), 200


@torneo_bp.route('/<int:torneo_id>/fases', methods=['GET'])
@jwt_required()
def get_torneo_fases(torneo_id):
    user = get_current_user()
    torneo = TorneoService.get_by_id(torneo_id)
    if not torneo:
        return jsonify({'error': 'Torneo no encontrado'}), 404
    if not ensure_torneo_organizador(user, torneo):
        return jsonify({'error': 'No autorizado'}), 403
    fases = torneo.fases
    return jsonify(fase_schema.dump(fases, many=True)), 200


@torneo_bp.route('/<int:torneo_id>', methods=['DELETE'])
@jwt_required()
def delete_torneo(torneo_id):
    user = get_current_user()
    torneo = TorneoService.get_by_id(torneo_id)
    if not torneo:
        return jsonify({'error': 'Torneo no encontrado'}), 404
    if not ensure_torneo_organizador(user, torneo):
        return jsonify({'error': 'No autorizado'}), 403
    if not ensure_management_role(user):
        return jsonify({'error': 'No autorizado'}), 403
    TorneoService.delete(torneo)
    return jsonify({'message': 'Torneo eliminado'}), 200


@torneo_bp.route('/<int:torneo_id>/reglas', methods=['PUT'])
@jwt_required()
def actualizar_reglas(torneo_id):
    """Actualiza el reglamento configurable del torneo."""
    user = get_current_user()
    torneo = TorneoService.get_by_id(torneo_id)
    if not torneo:
        return jsonify({'error': 'Torneo no encontrado'}), 404
    if not ensure_torneo_organizador(user, torneo):
        return jsonify({'error': 'No autorizado'}), 403
    if not ensure_management_role(user):
        return jsonify({'error': 'No autorizado'}), 403
    data = request.get_json() or {}
    try:
        reglas = ReglasSchema().load(data)
    except ValidationError as e:
        return jsonify({'error': e.messages}), 400
    torneo.reglas = reglas
    db.session.commit()
    return jsonify({'message': 'Reglamento actualizado', 'reglas': reglas}), 200


@torneo_bp.route('/<int:torneo_id>/fixture', methods=['POST'])
@jwt_required()
def generar_fixture(torneo_id):
    """Genera el fixture todos-contra-todos según las reglas del torneo.

    Body opcional:
      - reemplazar: bool (borra los partidos pendientes antes de regenerar)
      - programacion: {fecha_inicio: 'YYYY-MM-DD', hora_inicio: 'HH:MM',
                       dias_entre_jornadas: int, horas_entre_partidos: int}
      - espacios: [{fecha: 'YYYY-MM-DD', hora: 'HH:MM', locacion_id: int|null}, ...]
        cupos de juego (día, hora y sede) que se asignan en orden a los partidos
    """
    user = get_current_user()
    torneo = TorneoService.get_by_id(torneo_id)
    if not torneo:
        return jsonify({'error': 'Torneo no encontrado'}), 404
    if not ensure_torneo_organizador(user, torneo):
        return jsonify({'error': 'No autorizado'}), 403
    if not ensure_management_role(user):
        return jsonify({'error': 'No autorizado'}), 403
    data = request.get_json() or {}
    prog = data.get('programacion') or {}
    resumen, error = FixtureService.generar(
        torneo,
        reemplazar=bool(data.get('reemplazar')),
        fecha_inicio=prog.get('fecha_inicio'),
        hora_inicio=prog.get('hora_inicio'),
        dias_entre_jornadas=prog.get('dias_entre_jornadas', 7),
        horas_entre_partidos=prog.get('horas_entre_partidos', 2),
        espacios=data.get('espacios'),
    )
    if error:
        return jsonify({'error': error}), 400
    return jsonify({'message': 'Fixture generado', **resumen}), 201


@torneo_bp.route('/<int:torneo_id>/fase-final', methods=['POST'])
@jwt_required()
def generar_fase_final(torneo_id):
    """Clasifica los primeros N según tabla y crea el cruce final/semifinales."""
    user = get_current_user()
    torneo = TorneoService.get_by_id(torneo_id)
    if not torneo:
        return jsonify({'error': 'Torneo no encontrado'}), 404
    if not ensure_torneo_organizador(user, torneo):
        return jsonify({'error': 'No autorizado'}), 403
    if not ensure_management_role(user):
        return jsonify({'error': 'No autorizado'}), 403
    data = request.get_json() or {}
    resumen, error = FixtureService.generar_fase_final(
        torneo,
        tiempo_extra=_bool(data.get('tiempo_extra')),
        penales=_bool(data.get('penales')),
    )
    if error:
        return jsonify({'error': error}), 400
    return jsonify({'message': 'Fase final generada', **resumen}), 201