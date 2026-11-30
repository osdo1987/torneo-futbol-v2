"""Desempate en fase final: tiempo extra y penales

Revision ID: 0019_desempate_fase_final
Revises: 0018_evento_cambio_snapshot
Create Date: 2026-11-30
"""
from alembic import op
import sqlalchemy as sa


revision = '0019_desempate_fase_final'
down_revision = '0018_evento_cambio_snapshot'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('fases', sa.Column('permite_tiempo_extra', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('fases', sa.Column('permite_penales', sa.Boolean(), nullable=False, server_default=sa.false()))
    # Las fases eliminatorias ya existentes pasan a permitir ambos desempates.
    op.execute("UPDATE fases SET permite_tiempo_extra = true, permite_penales = true WHERE tipo = 'ELIMINATORIA'")
    op.alter_column('fases', 'permite_tiempo_extra', server_default=None)
    op.alter_column('fases', 'permite_penales', server_default=None)

    op.add_column('partidos', sa.Column('tiempo_extra', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('partidos', sa.Column('penales_local', sa.Integer(), nullable=True))
    op.add_column('partidos', sa.Column('penales_visitante', sa.Integer(), nullable=True))


def downgrade():
    op.drop_column('partidos', 'penales_visitante')
    op.drop_column('partidos', 'penales_local')
    op.drop_column('partidos', 'tiempo_extra')
    op.drop_column('fases', 'permite_penales')
    op.drop_column('fases', 'permite_tiempo_extra')
