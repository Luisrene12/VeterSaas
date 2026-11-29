#!/bin/bash
set -e

echo "Waiting for MySQL at ${DB_HOST}:${DB_PORT}..."
php -r "
\$host = getenv('DB_HOST') ?: 'db';
\$port = getenv('DB_PORT') ?: '3306';
\$db   = getenv('DB_DATABASE') ?: 'vetsaas';
\$user = getenv('DB_USERNAME') ?: 'vetsaas';
\$pass = getenv('DB_PASSWORD') ?: 'vetsaas_secret';
for (\$i = 0; \$i < 60; \$i++) {
    try {
        new PDO(\"mysql:host=\$host;port=\$port;dbname=\$db\", \$user, \$pass);
        echo \"MySQL is ready!\n\";
        exit(0);
    } catch (Exception \$e) {
        sleep(2);
    }
}
fwrite(STDERR, \"Could not connect to MySQL\n\");
exit(1);
"

php artisan config:clear
php artisan migrate --force

# Seed only if users table is empty
USER_COUNT=$(php artisan tinker --execute="echo \App\Models\User::count();" 2>/dev/null | tr -dc '0-9')
if [ "${USER_COUNT:-0}" = "0" ]; then
    echo "Seeding initial database data..."
    php artisan db:seed --force
fi

echo "Starting Laravel server on 0.0.0.0:8000..."
exec php artisan serve --host=0.0.0.0 --port=8000
