import asyncio
import asyncpg
import os
from dotenv import load_dotenv

load_dotenv()

async def main():
    db_url = os.getenv("DATABASE_URL")
    if db_url.startswith("postgresql+asyncpg://"):
        db_url = db_url.replace("postgresql+asyncpg://", "postgresql://")
    
    conn = await asyncpg.connect(db_url)
    
    try:
        await conn.execute("ALTER TYPE user_role_enum ADD VALUE 'FINANCE'")
        print("Added FINANCE to user_role_enum")
    except Exception as e:
        print(f"FINANCE enum might already exist: {e}")

    try:
        await conn.execute("ALTER TYPE fee_status_enum ADD VALUE 'PARTIAL'")
        print("Added PARTIAL to fee_status_enum")
    except Exception as e:
        print(f"PARTIAL enum might already exist: {e}")
        
    try:
        await conn.execute("ALTER TABLE fee_records ADD COLUMN amount_paid NUMERIC(10, 2) NOT NULL DEFAULT 0")
        print("Added amount_paid to fee_records")
    except Exception as e:
        print(f"Column amount_paid might already exist: {e}")
        
    await conn.close()

if __name__ == '__main__':
    asyncio.run(main())
