-- Create user with password
CREATE USER stocky_user WITH PASSWORD 'AdityaRaj';

-- Grant ownership of your database to that user
ALTER DATABASE stocky_backend OWNER TO stocky_user;

-- Grant privileges
GRANT ALL PRIVILEGES ON DATABASE stocky_backend TO stocky_user;