<?php

// The settings the pack's test app adds to the application template's web
// configuration (config/web.php merges them in): addresses without index.php,
// the roles of the accounts in the database, the list five records to a page,
// the contact form's verification code fixed to "testme" (as the template's
// own tests set it), and the debug toolbar open to every address while the app
// is in development mode (DDEV's router is not 127.0.0.1).

$config = [
    'components' => [
        'urlManager' => [
            'enablePrettyUrl' => true,
            'showScriptName' => false,
            'rules' => [],
        ],
        'authManager' => [
            'class' => 'yii\rbac\DbManager',
        ],
    ],
    'container' => [
        'definitions' => [
            'yii\data\Pagination' => ['defaultPageSize' => 5],
        ],
    ],
    'controllerMap' => [
        'webship-test' => 'app\components\WebshipTestFixtureController',
    ],
];

if (defined('YII_ENV_DEV') && YII_ENV_DEV) {
    $config['modules']['debug']['allowedIPs'] = ['*'];
    $config['modules']['gii']['allowedIPs'] = ['*'];
}

return $config;
