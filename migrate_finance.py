import asyncio
from sqlalchemy import text
from app.core.database import AsyncSessionLocal

async def upgrade_db():
    async with AsyncSessionLocal() as session:
        # Add new enum values (PostgreSQL specific)
        # ENUM additions must be done outside transaction OR committed individually if using certain postgres versions.
        # usually `ALTER TYPE ... ADD VALUE` cannot be executed inside a transaction block in older postgres.
        # We will set isolation level to autocommit or just execute them via underlying connection.
        
        conn = await session.connection()
        await conn.execute(text("COMMIT")) # End implicit transaction
        
        try:
            await conn.execute(text("ALTER TYPE user_role_enum ADD VALUE IF NOT EXISTS 'FINANCE';"))
            print("Added FINANCE to user_role_enum")
        except Exception as e:
            print(f"Enum FINANCE exists or error: {e}")
            
        try:
            await conn.execute(text("ALTER TYPE fee_status_enum ADD VALUE IF NOT EXISTS 'PARTIAL';"))
            print("Added PARTIAL to fee_status_enum")
        except Exception as e:
            print(f"Enum PARTIAL exists or error: {e}")

        # Add column amount_paid
        try:
            await conn.execute(text("ALTER TABLE fee_records ADD COLUMN amount_paid NUMERIC(10, 2) NOT NULL DEFAULT 0;"))
            print("Added amount_paid to fee_records")
        except Exception as e:
            print(f"Column amount_paid exists or error: {e}")
            
if __name__ == "__main__":
    asyncio.run(upgrade_db())
