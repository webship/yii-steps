<?php

namespace app\components;

use yii\web\Controller;

/**
 * One page of the test app's own, for the error page steps: /webship-test/error
 * fails on purpose (HTTP 500).
 */
class WebshipTestFixtureController extends Controller
{
    public function actionError()
    {
        throw new \RuntimeException('Webship test page: this page fails on purpose.');
    }
}
