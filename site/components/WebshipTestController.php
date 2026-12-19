<?php

namespace app\components;

use yii\filters\AccessControl;
use yii\web\Controller;

/**
 * The base class the code generator gives the controller of the test app's
 * list (its "baseControllerClass" option): the access control filter with the
 * roles of the test app. A visitor is sent to the login form; a viewer may
 * read the list and a record, an editor may also add and change records, an
 * administrator may also delete them. Any other account gets HTTP 403.
 */
class WebshipTestController extends Controller
{
    public function behaviors()
    {
        return [
            'access' => [
                'class' => AccessControl::class,
                'rules' => [
                    ['allow' => true, 'actions' => ['index', 'view'], 'roles' => ['viewRecords']],
                    ['allow' => true, 'actions' => ['create', 'update'], 'roles' => ['changeRecords']],
                    ['allow' => true, 'actions' => ['delete'], 'roles' => ['deleteRecords']],
                ],
            ],
        ];
    }
}
