<?php

namespace app\models;

use Yii;
use yii\db\ActiveRecord;
use yii\web\Application;

/**
 * The base class the code generator gives the model of the test app's list
 * (its "baseClass" option): after a save or a deletion made from a page, the
 * next page shows a flash message that names the record ("Country added:
 * Webship test country"). Records saved from the console leave no message.
 */
class WebshipTestRecord extends ActiveRecord
{
    /** The kind of record, as the messages name it. */
    protected function webshipTestKind()
    {
        return (new \ReflectionClass($this))->getShortName();
    }

    /** The name of the record, as the messages name it. */
    protected function webshipTestName()
    {
        return $this->hasAttribute('name') ? (string) $this->getAttribute('name') : (string) implode(', ', (array) $this->getPrimaryKey(true));
    }

    private function webshipTestFlash($text)
    {
        if (Yii::$app instanceof Application && Yii::$app->has('session')) {
            Yii::$app->session->addFlash('success', $text);
        }
    }

    public function afterSave($insert, $changedAttributes)
    {
        parent::afterSave($insert, $changedAttributes);
        $this->webshipTestFlash(sprintf('%s %s: %s', $this->webshipTestKind(), $insert ? 'added' : 'saved', $this->webshipTestName()));
    }

    public function afterDelete()
    {
        parent::afterDelete();
        $this->webshipTestFlash(sprintf('%s deleted: %s', $this->webshipTestKind(), $this->webshipTestName()));
    }
}
