<?php

// The settings the pack's test app adds to the application template's console
// configuration (config/console.php merges them in): the roles in the database.
return [
    'components' => [
        'authManager' => [
            'class' => 'yii\rbac\DbManager',
        ],
    ],
];
